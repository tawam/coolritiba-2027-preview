(() => {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.className = "festival-depth";
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");
  if (!context) return;
  document.body.append(canvas);

  // Volumes derived from the capsule, circle and triangle in the anniversary artwork.
  function arc(centerX, radius, start, sweep, segments = 16) {
    return Array.from({length: segments + 1}, (_, index) => {
      const angle = start + sweep * index / segments;
      return [centerX + Math.cos(angle) * radius, Math.sin(angle) * radius];
    });
  }

  function extrusion(outline, thickness) {
    const rings = [[.90, -.5], [1, -.35], [1, .35], [.90, .5]];
    const vertices = rings.map(([scale, depth]) =>
      outline.map(([x, y]) => [x * scale, y * scale, thickness * depth]));
    const faces = [
      {points: [...vertices[0]].reverse(), surface: "back"},
      {points: vertices[3], surface: "front"}
    ];
    for (let ring = 0; ring < 3; ring++) {
      const a = vertices[ring];
      const b = vertices[ring + 1];
      for (let i = 0; i < outline.length; i++) {
        const j = (i + 1) % outline.length;
        faces.push({points: [a[i], a[j], b[j], b[i]], surface: ring === 1 ? "side" : "bevel"});
      }
    }
    return faces;
  }

  const capsule = extrusion([
    ...arc(.25, .26, -Math.PI / 2, Math.PI),
    ...arc(-.25, .26, Math.PI / 2, Math.PI)
  ], .27);
  const circle = extrusion(arc(0, .51, 0, Math.PI * 2, 36).slice(0, -1), .35);
  const triangle = extrusion([[0,-.55], [.58,.41], [-.58,.41]], .23);

  const pieces = [
    {region:"#inicio", mesh:capsule, hue:328, x:.065, y:.68, bend:-1, size:197, rx:-.45, ry:.48, rz:-.60},
    {region:"#inicio", mesh:triangle, hue:51, x:.965, y:.27, bend:1, size:190, rx:.45, ry:-.32, rz:.27},
    {region:"#line-up", mesh:circle, hue:170, x:.966, y:.71, bend:-1, size:147, rx:.54, ry:.58, rz:.39},
    {region:"#cartaz", mesh:capsule, hue:288, x:.031, y:.53, bend:1, size:165, rx:-.35, ry:.49, rz:.65}
  ].map(piece => ({...piece, element: document.querySelector(piece.region)}))
    .filter(piece => piece.element);

  let width = 0;
  let height = 0;
  let scroll = window.scrollY;
  let frame = 0;

  function projectShape(piece, distance, phase, small) {
    const progress = Math.max(-1.3, Math.min(1.3, distance / height));
    const scale = small ? Math.min(80, width * .19) : Math.min(piece.size, width * .14);
    const x = width * piece.x + progress * piece.bend * scale * .35;
    const y = distance + Math.min(piece.element.offsetHeight, height) * piece.y -
      progress * scale * .95;
    if (y < -scale || y > height + scale) return;

    const ax = piece.rx + phase * .21;
    const ay = piece.ry + phase * .33 * piece.bend;
    const az = piece.rz - phase * .38 * piece.bend;
    const sinX = Math.sin(ax), cosX = Math.cos(ax);
    const sinY = Math.sin(ay), cosY = Math.cos(ay);
    const sinZ = Math.sin(az), cosZ = Math.cos(az);
    const faces = piece.mesh.map(face => {
      const points = face.points.map(([px, py, pz]) => {
        const tiltedY = py * cosX - pz * sinX;
        const tiltDepth = py * sinX + pz * cosX;
        const turnedX = px * cosY + tiltDepth * sinY;
        const z = tiltDepth * cosY - px * sinY;
        const perspective = scale / (1 - z * .30);
        return [
          x + (turnedX * cosZ - tiltedY * sinZ) * perspective,
          y + (turnedX * sinZ + tiltedY * cosZ) * perspective,
          z
        ];
      });
      const depth = points.reduce((total, point) => total + point[2], 0) / points.length;
      const area = points.reduce((sum, [px, py], index) => {
        const [qx, qy] = points[(index + 1) % points.length];
        return sum + px * qy - py * qx;
      }, 0);
      return {points, depth, area, surface: face.surface};
    }).filter(face => face.area > 0).sort((a, b) => a.depth - b.depth);

    const color = (lightness, hueOffset = 0) => `hsl(${piece.hue + hueOffset} 88% ${lightness}%)`;
    const gradient = context.createLinearGradient(x - scale * .3, y - scale * .55, x + scale * .32, y + scale * .63);
    gradient.addColorStop(0, color(82, 8));
    gradient.addColorStop(.32, color(62, 2));
    gradient.addColorStop(1, color(36, -15));
    for (const {points, surface, depth} of faces) {
      context.beginPath();
      context.moveTo(...points[0].slice(0, 2));
      for (let i = 1; i < points.length; i++) context.lineTo(...points[i].slice(0, 2));
      context.closePath();
      const sideLight = 28 + (y - points[0][1]) / scale * 24 + depth * 20;
      context.fillStyle = surface === "front" ? gradient : color(sideLight + (surface === "bevel" ? 12 : 0), -7);
      context.fill();
      context.strokeStyle = context.fillStyle;
      context.lineWidth = .7;
      context.stroke();
    }
  }

  function draw() {
    frame = 0;
    if (preference.matches || document.hidden) return;
    const target = window.scrollY;
    const difference = target - scroll;
    scroll = Math.abs(difference) > .4 ? scroll + difference * .09 : target;
    context.clearRect(0, 0, width, height);
    const small = width <= 680;
    for (const piece of pieces) {
      if (small && piece.region === "#cartaz") continue;
      const distance = piece.element.getBoundingClientRect().top + target - scroll;
      projectShape(piece, distance, Math.max(-1.4, Math.min(1.4, distance / height)), small);
    }
    if (scroll !== target) schedule();
  }

  function schedule() {
    if (!frame && !preference.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function sizeCanvas() {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    schedule();
  }

  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", sizeCanvas, {passive:true});
  document.addEventListener("visibilitychange", schedule);
  preference.addEventListener("change", () => {
    scroll = window.scrollY;
    schedule();
  });
  sizeCanvas();
})();
