/* ==========================================================================
   ARGENTUM PREMIUM: home section 05, the signature moment.
   The section pins while you scroll; the Ferrari 458 from the Workshop turns
   through 300 degrees and its paint changes colour segment by segment.
   Phones, reduced motion, data saver or no WebGL: the six Studio renders
   cross-fade with scroll instead (handled here too, before any 3D loads).
   ========================================================================== */
const sec = document.getElementById('studio');
if (sec && sec.classList.contains('s3d')) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const COLS = JSON.parse(sec.dataset.colours);           // [name, hex, render key]
  const N = COLS.length;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  const imgs = [...sec.querySelectorAll('.s3d__fallback img')];
  const dashes = [...sec.querySelectorAll('.s3d__dash i')];
  const nameEl = document.getElementById('s3dName');
  const canvas = sec.querySelector('.s3d__canvas');

  /* progress -> which colour, and how far into the blend towards the next one */
  const state = (p) => {
    const seg = clamp(p, 0, .9999) * N, i = Math.floor(seg), local = seg - i;
    const blend = i < N - 1 ? smooth(.62, 1, local) : 0;
    return { i, blend, shown: blend > .5 ? i + 1 : i };
  };

  /* typed colour name */
  let typed = 0, typeTimer = null;
  const setName = (k) => {
    if (k === typed || !nameEl) return; typed = k;
    const txt = COLS[k][0]; clearInterval(typeTimer);
    if (reduce) { nameEl.textContent = txt; return; }
    let n = 0; nameEl.textContent = '';
    typeTimer = setInterval(() => { nameEl.textContent = txt.slice(0, ++n); if (n >= txt.length) clearInterval(typeTimer); }, 30);
  };

  const paintFallback = (st) => {
    imgs.forEach((im, k) => {
      const o = k === st.i ? 1 : (k === st.i + 1 ? st.blend : 0);
      im.style.opacity = o.toFixed(3);
      im.style.zIndex = k === st.i + 1 ? 2 : (k === st.i ? 1 : 0);
    });
  };
  const paintUI = (p, st) => {
    dashes.forEach((x, k) => x.classList.toggle('is-on', k <= st.shown));
    setName(st.shown);
    sec.classList.toggle('is-moving', p > .02);
  };

  let p = 0, target = 0, three = null;
  const progress = () => { const r = sec.getBoundingClientRect(); return { r, t: clamp(-r.top / Math.max(1, r.height - innerHeight)) }; };

  const loop = () => {
    const { r, t } = progress();
    target = t;
    const near = r.top < innerHeight * 2.2 && r.bottom > -innerHeight;
    if (near) {
      p += (target - p) * .1; if (Math.abs(target - p) < .0004) p = target;
      const st = state(p);
      paintUI(p, st);
      if (three && three.ready) three.frame(p, st); else paintFallback(st);
    }
    if (near && !three && use3D()) three = init3D();
    requestAnimationFrame(loop);
  };

  const use3D = () => {
    if (reduce || saveData || innerWidth < 768) return false;
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  };

  /* ---------------- 3D ---------------- */
  function init3D() {
    const api = { ready: false, frame() {} };
    (async () => {
      try {
        const THREE = await import('three');
        const [{ GLTFLoader }, { DRACOLoader }, { Reflector }] = await Promise.all([
          import('three/addons/loaders/GLTFLoader.js'),
          import('three/addons/loaders/DRACOLoader.js'),
                    import('three/addons/objects/Reflector.js'),
        ]);

        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.0;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x0b0b0a, 1);

        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x0b0b0a, 11, 24);
        const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);

        // reflections: a soft room plus three long light strips the paint can catch
        const pmrem = new THREE.PMREMGenerator(renderer);
        // a dark studio for reflections: black room, long overhead strips and two side softboxes
        const envScene = new THREE.Scene(); envScene.background = new THREE.Color(0x050505);
        const hot = (k) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); m.color.setScalar(k); return m; };
        [-2.4, -.8, .8, 2.4].forEach((x) => { const st = new THREE.Mesh(new THREE.BoxGeometry(.22, .04, 7), hot(9)); st.position.set(x, 4.2, 0); envScene.add(st); });
        const sideL = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), hot(2.2)); sideL.position.set(-6, 2, 0); sideL.rotation.y = Math.PI / 2; envScene.add(sideL);
        const sideR = sideL.clone(); sideR.position.x = 6; sideR.rotation.y = -Math.PI / 2; envScene.add(sideR);
        const back = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.4), hot(1.2)); back.position.set(0, 2.2, -7); envScene.add(back);
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x0a0a0a })); ground.rotation.x = -Math.PI / 2; envScene.add(ground);
        scene.environment = pmrem.fromScene(envScene, 0.02).texture;

        // visible studio: floor, back wall, glowing strips
        // polished studio floor: a real reflection under a smoky, slightly rough top layer
        const mirror = new Reflector(new THREE.CircleGeometry(14, 64), { textureWidth: 1024, textureHeight: 1024, color: 0x777777 });
        mirror.rotation.x = -Math.PI / 2; scene.add(mirror);
        const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x121211, roughness: .5, metalness: 0, transparent: true, opacity: .8, envMapIntensity: .4 }));
        floor.rotation.x = -Math.PI / 2; floor.position.y = .002; scene.add(floor);
        // back wall with a soft pool of light behind the car
        const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 512;
        const wx = wc.getContext('2d'); const wg = wx.createRadialGradient(560, 330, 20, 560, 330, 520);
        wg.addColorStop(0, '#2a2927'); wg.addColorStop(.45, '#151514'); wg.addColorStop(1, '#0b0b0a');
        wx.fillStyle = wg; wx.fillRect(0, 0, 1024, 512);
        const wallTex = new THREE.CanvasTexture(wc); wallTex.colorSpace = THREE.SRGBColorSpace;
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ map: wallTex }));
        wall.position.set(0, 8, -9); scene.add(wall);
        // soft contact shadow under the car
        const sh = document.createElement('canvas'); sh.width = sh.height = 256;
        const sx = sh.getContext('2d'); const gr = sx.createRadialGradient(128, 128, 10, 128, 128, 128);
        gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.55, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        sx.fillStyle = gr; sx.fillRect(0, 0, 256, 256);
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
        shadow.rotation.x = -Math.PI / 2; shadow.position.y = .006; scene.add(shadow);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x0a0a0a, .25));
        const key = new THREE.DirectionalLight(0xffffff, 1.2); key.position.set(3, 6, 4); scene.add(key);

        // the car
        const draco = new DRACOLoader(); draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
        const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
        const gltf = await loader.loadAsync('https://onlinepixelcode-collab.github.io/argentum-premium/assets/models/ferrari.glb');
        const inner = gltf.scene; const car = new THREE.Group(); car.add(inner);
        inner.rotation.y = Math.PI; inner.updateMatrixWorld(true);
        let b0 = new THREE.Box3().setFromObject(inner, true); const s0 = b0.getSize(new THREE.Vector3());
        inner.scale.setScalar(4.53 / Math.max(s0.x, s0.z)); inner.updateMatrixWorld(true);
        b0 = new THREE.Box3().setFromObject(inner, true); const c0 = b0.getCenter(new THREE.Vector3());
        inner.position.set(-c0.x, -b0.min.y, -c0.z);
        scene.add(car);

        const paint = new THREE.MeshPhysicalMaterial({ color: COLS[0][1], metalness: .35, roughness: .3, clearcoat: 1, clearcoatRoughness: .015, envMapIntensity: 1.3 });
        const rubber = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: .86, metalness: 0, envMapIntensity: .3 });
        const chrome = new THREE.MeshStandardMaterial({ color: 0xe6e8ea, metalness: 1, roughness: .08, envMapIntensity: 1.4 });
        const darkMetal = new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 1, roughness: .22, envMapIntensity: 1.2 });
        inner.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m.emissive) { m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 0; } });   // lights stay off
          const nm = mats.map((m) => m.name).join(' ');
          if (/Body_Color/.test(nm)) o.material = paint;
          else if (/Tires/.test(nm)) o.material = rubber;
          else if (/metal_chrome/.test(nm)) o.material = chrome;
          else if (/metal_gray/.test(nm)) o.material = darkMetal;
          else mats.forEach((m) => { if ('envMapIntensity' in m) m.envMapIntensity = Math.max(m.envMapIntensity || 1, 1); });
        });
        inner.updateMatrixWorld(true);
        addBadges(THREE, inner);

        const colors = COLS.map((c) => new THREE.Color(c[1]));
        const tmp = new THREE.Color();
        const target3 = new THREE.Vector3(0, .58, 0);

        const resize = () => {
          const w = canvas.clientWidth, h = canvas.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          // keep the car right of the headline on wide screens
          const shift = w > 1100 ? -w * .17 : w > 900 ? -w * .12 : 0;
          camera.setViewOffset(w, h, shift, 0, w, h);
          camera.updateProjectionMatrix();
          dirty = true;
        };
        let dirty = true, lastP = -1;
        addEventListener('resize', resize);

        api.frame = (pp, st) => {
          if (Math.abs(pp - lastP) < .00005 && !dirty) return;
          lastP = pp; dirty = false;
          tmp.copy(colors[st.i]).lerp(colors[Math.min(N - 1, st.i + 1)], st.blend);
          paint.color.copy(tmp);
          car.rotation.y = -0.55 + pp * Math.PI * 1.65;
          const dist = 12.4 - smooth(0, 1, pp) * 1.8;              // a slow dolly in
          camera.position.set(Math.sin(.78) * dist, 1.9 - pp * .35, Math.cos(.78) * dist);
          camera.lookAt(target3);
          renderer.render(scene, camera);
        };

        resize();
        api.frame(p, state(p));
        api.ready = true;
        sec.classList.add('is-3d');
      } catch (e) {
        console.warn('Studio 3D fell back to renders:', e && e.message);
        api.ready = false;
      }
    })();
    return api;
  }

  /* Ferrari badges: the model's shields and wheel caps are plain yellow, map the logos on (same as the Studio) */
  function addBadges(THREE, car) {
    const texLoader = new THREE.TextureLoader();
    const badgeTex = (file) => { const t = texLoader.load(file); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t; };
    const shieldTex = badgeTex('https://onlinepixelcode-collab.github.io/argentum-premium/assets/models/badge-atlas.png'), capTex = badgeTex('https://onlinepixelcode-collab.github.io/argentum-premium/assets/models/badge-cap.png');
    const mkMat = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.4, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 0.45 });
    const v = new THREE.Vector3(), ATL = 338 / 624;
    const planarUV = (m, pick) => {
      m.updateWorldMatrix(true, false);
      const pos = m.geometry.attributes.position, n = pos.count, pts = [];
      for (let i = 0; i < n; i++) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).clone());
      const grp = new Int32Array(n).fill(-1), groups = [];
      for (let i = 0; i < n; i++) {
        if (grp[i] >= 0) continue;
        const id = groups.length, list = [i]; grp[i] = id;
        for (let q = 0; q < list.length; q++) for (let j = 0; j < n; j++) if (grp[j] < 0 && pts[j].distanceTo(pts[list[q]]) < 0.12) { grp[j] = id; list.push(j); }
        groups.push(list);
      }
      const uv = new Float32Array(n * 2);
      groups.forEach((list) => {
        const bb = new THREE.Box3(); list.forEach((i) => bb.expandByPoint(pts[i]));
        const sz = bb.getSize(new THREE.Vector3());
        const cx = (bb.min.x + bb.max.x) / 2;
        const nose = pick === 'shield' && Math.abs(cx) < 0.2 && bb.min.z > 1.8;
        const side = !nose && sz.x <= sz.z;
        const u0 = pick === 'cap' ? 0 : (nose ? ATL : 0), u1 = pick === 'cap' ? 1 : (nose ? 1 : ATL);
        list.forEach((i) => {
          const a = pts[i];
          let u = side ? (a.z - bb.min.z) / (sz.z || 1) : (a.x - bb.min.x) / (sz.x || 1);
          if (side && a.x > 0) u = 1 - u;
          let t = (a.y - bb.min.y) / (sz.y || 1);
          if (nose) t = ((a.y - bb.min.y) / (sz.y || 1) + (bb.max.z - a.z) / (sz.z || 1)) / 2;
          uv[i * 2] = u0 + u * (u1 - u0); uv[i * 2 + 1] = 1 - t;
        });
      });
      m.geometry = m.geometry.clone();
      m.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    };
    car.traverse((o) => {
      if (!o.isMesh || !o.material || o.material.name !== 'Ferrari_Yellow') return;
      const cap = /^centre/.test(o.name);
      try { planarUV(o, cap ? 'cap' : 'shield'); o.material = mkMat(cap ? capTex : shieldTex); } catch (e) { /* keep plain yellow */ }
    });
  }

  requestAnimationFrame(loop);
}
