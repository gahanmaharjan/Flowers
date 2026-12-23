import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBouquetGroup, createFloatingPetalGeometry, type BouquetAssetBag } from './geometry';
import { BOUQUET_THEMES, type BouquetPaletteId } from './palettes';
import { createContactShadowTexture, createSparkleSpriteTexture } from './textures';

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface FloatingPetalState {
  mesh: THREE.Mesh;
  radius: number;
  angle: number;
  angularSpeed: number;
  y: number;
  fallSpeed: number;
  swayPhase: number;
  rotSpeed: THREE.Vector3;
}

const DEFAULT_CAM_POS = new THREE.Vector3(0.1, 3.05, 8.2);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.95, 0);

// Pre-allocated math helpers outside the render loop to avoid GC stalls
const _desiredCam = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

export class BouquetScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private bouquetAnchor: THREE.Group;
  private currentBouquet: THREE.Group | null = null;
  private currentBag: BouquetAssetBag | null = null;
  private currentPalette: BouquetPaletteId;

  private petalsGroup: THREE.Group;
  private petals: FloatingPetalState[] = [];
  private petalGeo: THREE.BufferGeometry;
  private petalMaterials: THREE.MeshStandardMaterial[] = [];

  private sparklePoints: THREE.Points;
  private sparkleGeo: THREE.BufferGeometry;
  private sparkleMat: THREE.PointsMaterial;
  private sparkleTex: THREE.CanvasTexture;
  private sparkleBasePositions: Float32Array;
  private sparkleSpeeds: Float32Array;

  private shadowMesh: THREE.Mesh;
  private shadowGeo: THREE.PlaneGeometry;
  private shadowMat: THREE.MeshBasicMaterial;
  private shadowTex: THREE.CanvasTexture;

  private envTexture: THREE.Texture;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private revealProgress = 0;
  private autoRotateEnabled = true;
  private resetTransitionActive = false;
  private prefersReducedMotion = false;

  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private onResizeBound: () => void;

  constructor(container: HTMLElement, initialPalette: BouquetPaletteId = 'classic') {
    this.container = container;
    this.currentPalette = initialPalette;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D bouquet of roses and tulips');
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x1b0912, 0.032);

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    this.camera.position.copy(DEFAULT_CAM_POS);

    // Studio environment reflections (RoomEnvironment) on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // Balanced romantic studio lighting rig (warm golden key, cool plum sky fill, rose rim)
    const hemi = new THREE.HemisphereLight(0xf6dce8, 0x3b1824, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe6c2, 2.35);
    keyLight.position.set(5.5, 8.2, 6.2);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 26;
      const d = 5.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.radius = 4;
    }
    this.scene.add(keyLight);

    // Soft cool-lavender opposite fill
    const fillLight = new THREE.DirectionalLight(0xd2c4e8, 0.72);
    fillLight.position.set(-6.0, 3.2, 4.0);
    this.scene.add(fillLight);

    // Luminous rose-pink translucent rim / backlight
    const rimLight = new THREE.DirectionalLight(0xff9bb8, 1.55);
    rimLight.position.set(-3.2, 5.4, -7.2);
    this.scene.add(rimLight);

    // Subtle warm golden low bounce to illuminate underside of kraft paper & bow
    const bounceLight = new THREE.PointLight(0xffd2a8, 1.4, 14, 1.5);
    bounceLight.position.set(0.6, -1.6, 3.6);
    this.scene.add(bounceLight);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 13.5;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI * 0.68;
    this.controls.autoRotate = !this.isSoftwareGl && !this.prefersReducedMotion && this.autoRotateEnabled;
    this.controls.autoRotateSpeed = 0.85;
    this.controls.addEventListener('start', () => {
      this.resetTransitionActive = false;
    });
    this.controls.update();

    // Grounded soft contact shadow below bouquet stems
    this.shadowTex = createContactShadowTexture();
    this.shadowGeo = new THREE.PlaneGeometry(5.6, 5.6);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = -3.02;
    this.scene.add(this.shadowMesh);

    // Anchor group for entrance animation & organic breathing sway
    this.bouquetAnchor = new THREE.Group();
    this.scene.add(this.bouquetAnchor);

    // Drifting ambient translucent petals
    this.petalsGroup = new THREE.Group();
    this.scene.add(this.petalsGroup);
    this.petalGeo = createFloatingPetalGeometry();
    this.initFloatingPetals(initialPalette);

    // Floating golden ambient sparkles
    this.sparkleTex = createSparkleSpriteTexture();
    const sparkleCount = 90;
    const positions = new Float32Array(sparkleCount * 3);
    this.sparkleBasePositions = new Float32Array(sparkleCount * 3);
    this.sparkleSpeeds = new Float32Array(sparkleCount);
    for (let i = 0; i < sparkleCount; i++) {
      const r = 1.6 + Math.random() * 4.8;
      const theta = Math.random() * Math.PI * 2;
      const x = Math.sin(theta) * r;
      const y = -2.4 + Math.random() * 7.6;
      const z = Math.cos(theta) * r;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.sparkleBasePositions[i * 3] = x;
      this.sparkleBasePositions[i * 3 + 1] = y;
      this.sparkleBasePositions[i * 3 + 2] = z;
      this.sparkleSpeeds[i] = 0.28 + Math.random() * 0.48;
    }
    this.sparkleGeo = new THREE.BufferGeometry();
    this.sparkleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.sparkleMat = new THREE.PointsMaterial({
      size: 0.22,
      map: this.sparkleTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffe4bc,
    });
    this.sparklePoints = new THREE.Points(this.sparkleGeo, this.sparkleMat);
    this.scene.add(this.sparklePoints);

    // Build initial bouquet
    this.mountBouquet(initialPalette);

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event listeners
    this.onResizeBound = () => this.handleResize();
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.cancelFrame();
    };
    this.onContextRestoredBound = () => {
      if (!this.disposed) this.startLoop();
    };

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);

    this.lastTime = performance.now();
    this.startLoop();
  }

  private initFloatingPetals(paletteId: BouquetPaletteId): void {
    const colors = BOUQUET_THEMES[paletteId].petalColors;
    this.petalMaterials = colors.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.72,
          metalness: 0.0,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        })
    );

    const petalCount = 26;
    for (let i = 0; i < petalCount; i++) {
      const mat = this.petalMaterials[i % this.petalMaterials.length];
      const mesh = new THREE.Mesh(this.petalGeo, mat);
      const scale = 0.65 + Math.random() * 0.65;
      mesh.scale.setScalar(scale);

      const radius = 2.4 + Math.random() * 3.8;
      const angle = Math.random() * Math.PI * 2;
      const y = -2.8 + Math.random() * 7.8;

      mesh.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.petalsGroup.add(mesh);

      this.petals.push({
        mesh,
        radius,
        angle,
        angularSpeed: (0.06 + Math.random() * 0.08) * (Math.random() > 0.5 ? 1 : -1),
        y,
        fallSpeed: 0.22 + Math.random() * 0.24,
        swayPhase: Math.random() * Math.PI * 2,
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 0.9,
          (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 0.8
        ),
      });
    }
  }

  private disposeCurrentBouquet(): void {
    if (this.currentBouquet) {
      this.bouquetAnchor.remove(this.currentBouquet);
      this.currentBouquet = null;
    }
    if (this.currentBag) {
      this.currentBag.geometries.forEach((g) => g.dispose());
      this.currentBag.materials.forEach((m) => m.dispose());
      this.currentBag.textures.forEach((t) => t.dispose());
      this.currentBag = null;
    }
  }

  private mountBouquet(paletteId: BouquetPaletteId): void {
    this.disposeCurrentBouquet();
    const theme = BOUQUET_THEMES[paletteId];
    const { group, bag } = buildBouquetGroup(theme, this.maxAnisotropy, this.isSoftwareGl);
    this.currentBouquet = group;
    this.currentBag = bag;
    this.bouquetAnchor.add(group);

    // Sync drifting petal colors with the new bouquet palette
    theme.petalColors.forEach((hex, idx) => {
      if (this.petalMaterials[idx]) {
        this.petalMaterials[idx].color.set(hex);
      }
    });
  }

  public setPalette(paletteId: BouquetPaletteId): void {
    if (this.currentPalette === paletteId || this.disposed) return;
    this.currentPalette = paletteId;
    this.mountBouquet(paletteId);
    // Subtle flourish lift on palette swap
    this.revealProgress = Math.min(this.revealProgress, 0.75);
  }

  public replayEntrance(): void {
    this.revealProgress = 0;
    this.resetView();
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotateEnabled = enabled;
    this.controls.autoRotate = !this.isSoftwareGl && !this.prefersReducedMotion && enabled;
  }

  public resetView(): void {
    this.resetTransitionActive = true;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private cancelFrame(): void {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
      this.frameId = 0;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    this.cancelFrame();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.elapsed += dt;

      // Smooth bouquet entrance rise & scale flourish
      if (this.revealProgress < 1) {
        this.revealProgress = Math.min(1, this.revealProgress + dt * (this.prefersReducedMotion ? 4.0 : 1.15));
      }
      const easedReveal = 1 - Math.pow(1 - this.revealProgress, 3);
      this.bouquetAnchor.scale.setScalar(0.84 + 0.16 * easedReveal);
      const breathY = this.prefersReducedMotion ? 0 : Math.sin(this.elapsed * 0.9) * 0.055;
      const breathTilt = this.prefersReducedMotion ? 0 : Math.sin(this.elapsed * 0.55) * 0.018;
      this.bouquetAnchor.position.y = (1 - easedReveal) * -0.65 + breathY;
      this.bouquetAnchor.rotation.z = breathTilt;

      // Smooth damped camera reset when requested
      if (this.resetTransitionActive) {
        const lambda = 4.6;
        _desiredCam.copy(DEFAULT_CAM_POS);
        _desiredTarget.copy(DEFAULT_TARGET);
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredCam.x, lambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredCam.y, lambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredCam.z, lambda, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _desiredTarget.x, lambda, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _desiredTarget.y, lambda, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _desiredTarget.z, lambda, dt);
        if (this.camera.position.distanceTo(_desiredCam) < 0.03) {
          this.resetTransitionActive = false;
        }
      }

      // Gently animate drifting translucent petals
      if (!this.prefersReducedMotion) {
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          p.angle += p.angularSpeed * dt;
          p.y -= p.fallSpeed * dt;
          if (p.y < -3.4) {
            p.y = 4.8 + Math.random() * 1.2;
          }
          const radialSway = Math.sin(this.elapsed * 0.8 + p.swayPhase) * 0.28;
          p.mesh.position.set(
            Math.sin(p.angle) * (p.radius + radialSway),
            p.y,
            Math.cos(p.angle) * (p.radius + radialSway)
          );
          p.mesh.rotation.x += p.rotSpeed.x * dt;
          p.mesh.rotation.y += p.rotSpeed.y * dt;
          p.mesh.rotation.z += p.rotSpeed.z * dt;
        }

        // Gently rising golden sparkle motes
        const posAttr = this.sparkleGeo.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < this.sparkleSpeeds.length; i++) {
          const speed = this.sparkleSpeeds[i];
          let y = arr[i * 3 + 1] + speed * dt * 0.45;
          if (y > 5.4) y = -2.4;
          arr[i * 3 + 1] = y;
          arr[i * 3] = this.sparkleBasePositions[i * 3] + Math.sin(this.elapsed * 0.6 + i) * 0.22;
        }
        posAttr.needsUpdate = true;
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelFrame();
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.disposeCurrentBouquet();
    this.petalGeo.dispose();
    this.petalMaterials.forEach((m) => m.dispose());
    this.sparkleGeo.dispose();
    this.sparkleMat.dispose();
    this.sparkleTex.dispose();
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.shadowTex.dispose();
    this.envTexture.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
