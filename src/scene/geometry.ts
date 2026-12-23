import * as THREE from 'three';
import type { BouquetTheme, RosePalette, TulipPalette } from './palettes';
import {
  createKraftPaperTexture,
  createLeafTexture,
  createPetalVeiningBumpMap,
  createRosePetalColorMap,
  createSatinRibbonTexture,
  createTissuePaperTexture,
  createTulipTepalColorMap,
  createVelvetRoughnessMap,
} from './textures';

const GOLDEN_ANGLE = 2.399963229728653; // ~137.508 deg in radians

function createSeededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Shared disposable asset bundle generated for one bouquet build.
 */
export interface BouquetAssetBag {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

function trackGeo<T extends THREE.BufferGeometry>(bag: BouquetAssetBag, geo: T): T {
  bag.geometries.push(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(bag: BouquetAssetBag, mat: T): T {
  bag.materials.push(mat);
  return mat;
}

function trackTex<T extends THREE.Texture>(bag: BouquetAssetBag, tex: T): T {
  bag.textures.push(tex);
  return tex;
}

/**
 * Sculpted rose petal BufferGeometry with parametric cupping, reflexed upper edge,
 * delicate center-lip curl, and soft ruffled margin.
 * Pivot sits at the bottom-center claw of the petal for phyllotaxis placement.
 */
function createRosePetalGeometry(stage: number): THREE.BufferGeometry {
  const segU = 10;
  const segV = 12;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Stage 0: tight inner bud, 1: mid cup, 2: lush mid-outer, 3: softly reflexed outer guard
  const widthScale = [0.22, 0.34, 0.46, 0.56][stage];
  const heightScale = [0.42, 0.52, 0.61, 0.68][stage];
  const cupDepth = [0.16, 0.21, 0.22, 0.17][stage];
  const reflexAmount = [0.02, 0.08, 0.22, 0.38][stage];
  const topNotch = [0.015, 0.025, 0.032, 0.04][stage];
  const waveAmp = [0.006, 0.014, 0.024, 0.032][stage];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base claw, 1 = upper petal rim
    // Smooth botanical width envelope: narrow claw -> broad upper belly -> rounded crown
    const envelope = Math.sin(Math.pow(v, 0.72) * Math.PI * 0.94);
    const halfWidth = widthScale * (0.14 + 0.86 * envelope) * 0.5;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU; // 0..1
      const u = (uNorm - 0.5) * 2; // -1..1
      const absU = Math.abs(u);

      // Gentle heart-shaped dip at the very top center + soft organic ruffle
      const crownDip = Math.pow(v, 2.2) * topNotch * Math.exp(-absU * absU * 5.2);
      const sideRound = Math.pow(absU, 2.4) * Math.pow(v, 2.0) * 0.075 * heightScale;
      const y = v * heightScale - crownDip - sideRound;

      const x = u * halfWidth;

      // Transverse cupping (curves forward around the bloom center along -Z/+Z)
      // Positive Z points outward from center of bloom
      const cup = (1 - u * u) * cupDepth * Math.sin(v * Math.PI * 0.88);

      // Longitudinal curl: base tilts away, mid bellies outward (-Z), upper rim reflexes outward (-Z)
      const baseCurve = -Math.pow(v, 1.35) * (0.14 - stage * 0.02);
      const tipReflex = -Math.pow(Math.max(0, v - 0.42) / 0.58, 2.05) * reflexAmount;
      // Outer petals reflex especially gracefully at the upper center margin (classic rose scroll)
      const centerScroll =
        -Math.pow(Math.max(0, v - 0.56) / 0.44, 1.9) *
        (0.05 + stage * 0.075) *
        (1 - 0.55 * absU);

      // Delicate wavy edge ruffle on upper rim
      const ruffle =
        Math.sin(u * Math.PI * 2.15 + stage * 0.8) *
        waveAmp *
        Math.pow(v, 1.8) *
        (0.35 + 0.65 * absU);

      const z = baseCurve - cup + tipReflex + centerScroll + ruffle;

      verts.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Egg-cupped tulip tepal with narrow claw, broad luminous belly,
 * and subtly flared delicate tip.
 */
function createTulipTepalGeometry(isInner: boolean): THREE.BufferGeometry {
  const segU = 10;
  const segV = 14;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const maxWidth = isInner ? 0.43 : 0.47;
  const height = isInner ? 0.94 : 0.98;
  const cupRadius = isInner ? 0.24 : 0.285;
  const flareOut = isInner ? 0.085 : 0.14;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Narrow base, lush rounded lower-mid belly, gently pointed egg tip
    const widthProfile = Math.sin(Math.pow(v, 0.66) * Math.PI) * (1 - 0.08 * Math.pow(v, 3));
    const halfWidth = maxWidth * (0.12 + 0.88 * widthProfile) * 0.5;

    // Bowl profile: swells smoothly outward from receptacle, tucks gently inward near upper rim, then flares tip
    const radialEnvelope =
      Math.sin(Math.pow(v, 0.58) * Math.PI * 0.84) * cupRadius +
      Math.pow(Math.max(0, v - 0.72) / 0.28, 2.2) * flareOut;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = (uNorm - 0.5) * 2;
      const x = u * halfWidth;

      // Crosswise egg-cup curvature: center bellies outward (+Z), side edges curve inward (-Z) around the stamens
      const bellyOut = (1 - u * u) * (0.09 + 0.085 * Math.sin(v * Math.PI));
      const tipPoint = Math.pow(u * u, 1.3) * Math.pow(v, 3) * 0.065;
      const y = v * height - tipPoint;
      const z = radialEnvelope + bellyOut - u * u * 0.045;

      verts.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved green calyx sepal tucked beneath rose blooms.
 */
function createSepalGeometry(): THREE.BufferGeometry {
  const segU = 4;
  const segV = 8;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const width = 0.095 * (1 - Math.pow(v, 1.15)) * (0.4 + 0.9 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.7));
    const y = -0.02 + Math.sin(v * Math.PI * 0.55) * 0.06 - Math.pow(v, 2.0) * 0.24;
    const z = 0.12 + v * 0.42;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = (uNorm - 0.5) * 2;
      verts.push(u * width, y - (1 - u * u) * 0.015, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Broad arching ribbed tulip leaf geometry.
 */
function createTulipLeafGeometry(): THREE.BufferGeometry {
  const segU = 6;
  const segV = 14;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const halfWidth = 0.23 * Math.sin(Math.pow(v, 0.75) * Math.PI) * (0.28 + 0.72 * (1 - v * 0.25));
    const y = v * 2.15 - Math.pow(v, 2.4) * 0.42;
    const archZ = Math.pow(v, 1.55) * 0.78;
    const channel = 0.055 * (1 - v * 0.55);

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = (uNorm - 0.5) * 2;
      const x = u * halfWidth;
      const z = archZ + (1 - u * u) * -channel;
      verts.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved glossy rose leaflet geometry.
 */
function createRoseLeafletGeometry(): THREE.BufferGeometry {
  const segU = 6;
  const segV = 10;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Slight serrated botanical rhythm
    const serration = iv > 1 && iv < segV ? 1 + (iv % 2 === 0 ? 0.065 : -0.04) : 1;
    const halfWidth = 0.22 * Math.sin(Math.pow(v, 0.74) * Math.PI) * serration;
    const z = v * 0.72;
    const droop = -Math.pow(v, 1.75) * 0.2;

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = (uNorm - 0.5) * 2;
      const vCup = Math.abs(u) * 0.045 * Math.sin(v * Math.PI);
      verts.push(u * halfWidth, droop + vCup, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Rounded silver-dollar eucalyptus leaf geometry.
 */
function createEucalyptusLeafGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(0.18, 12);
  geo.scale(0.88, 1.06, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Gentle concave cup
    const z = -(x * x + y * y) * 0.45 + y * 0.08;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted artisanal florist wrapping sheet (curved flared pleated fan panel).
 */
function createWrappingSheetGeometry(
  arcSpan: number,
  topHeight: number,
  bottomRadius: number,
  topRadius: number,
  pleatCount: number,
  pleatDepth: number,
  pointPeak: number
): THREE.BufferGeometry {
  const segU = 28;
  const segV = 14;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = waist tie, 1 = upper flaring rim
    const baseY = v * topHeight;
    const baseR = THREE.MathUtils.lerp(bottomRadius, topRadius, Math.pow(v, 0.86));

    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = (uNorm - 0.5) * 2; // -1..1
      const angle = u * (arcSpan * 0.5);

      // Triangular florist corner peak at center of back/side sheets
      const peakLift = Math.pow(Math.max(0, 1 - Math.abs(u)), 1.35) * pointPeak * v;
      // Soft overlapping pleats that open outward toward top
      const pleat =
        Math.sin(uNorm * Math.PI * pleatCount) * pleatDepth * Math.pow(v, 1.1) +
        Math.cos(uNorm * Math.PI * 2) * 0.06 * v;
      // Slight gentle outward flare right near the top edge
      const lipFlare = Math.pow(Math.max(0, v - 0.65) / 0.35, 2.0) * 0.14;

      const r = baseR + pleat + lipFlare;
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      const y = baseY + peakLift;

      verts.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flat pinched satin ribbon loop or tail extruded along a 3D Catmull-Rom curve.
 */
function createRibbonStripGeometry(
  points: THREE.Vector3[],
  widthFn: (t: number) => number,
  segments = 30
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segments, false);
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const side = frames.binormals[i];
    const hw = widthFn(t) * 0.5;

    // Subtle transverse silk pillowing curve
    verts.push(p.x - side.x * hw, p.y - side.y * hw, p.z - side.z * hw);
    uvs.push(t, 0);

    verts.push(p.x + side.x * hw, p.y + side.y * hw, p.z + side.z * hw);
    uvs.push(t, 1);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, d);
    indices.push(a, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the entire lush, realistic 3D bouquet assembly wrapped in layered
 * kraft & blush tissue paper with satin ribbon bow and tied stem bundle.
 */
export function buildBouquetGroup(
  theme: BouquetTheme,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): { group: THREE.Group; bag: BouquetAssetBag } {
  const bag: BouquetAssetBag = { geometries: [], materials: [], textures: [] };
  const root = new THREE.Group();
  root.name = 'BouquetRoot';

  const rand = createSeededRng(2026);

  // Shared procedural micro-textures
  const petalBump = trackTex(bag, createPetalVeiningBumpMap(maxAnisotropy));
  const velvetRough = trackTex(bag, createVelvetRoughnessMap(maxAnisotropy));
  const roseLeafTex = trackTex(bag, createLeafTexture('#234227', '#38633b', maxAnisotropy));
  const tulipLeafTex = trackTex(bag, createLeafTexture('#345736', '#4f7a49', maxAnisotropy));
  const eucLeafTex = trackTex(bag, createLeafTexture('#5c7b72', '#84a499', maxAnisotropy));
  const kraftTex = trackTex(bag, createKraftPaperTexture(theme.kraftColor, maxAnisotropy));
  const tissueTex = trackTex(bag, createTissuePaperTexture(theme.tissueColor, maxAnisotropy));
  const tissueAccentTex = trackTex(bag, createTissuePaperTexture(theme.tissueAccent, maxAnisotropy));
  const ribbonTex = trackTex(bag, createSatinRibbonTexture(theme.ribbonColor, theme.ribbonSheen, maxAnisotropy));

  // Shared sculpted petal geometries (4 stages for roses, 2 for tulips)
  const rosePetalGeos = [0, 1, 2, 3].map((s) => trackGeo(bag, createRosePetalGeometry(s)));
  const tulipInnerGeo = trackGeo(bag, createTulipTepalGeometry(true));
  const tulipOuterGeo = trackGeo(bag, createTulipTepalGeometry(false));
  const sepalGeo = trackGeo(bag, createSepalGeometry());
  const receptacleGeo = trackGeo(bag, new THREE.SphereGeometry(0.145, 10, 8));
  receptacleGeo.scale(1, 0.85, 1);

  const dewdropGeo = trackGeo(bag, new THREE.SphereGeometry(0.032, 10, 8));
  dewdropGeo.scale(1.05, 0.72, 1.05);

  const stamenStemGeo = trackGeo(bag, new THREE.CylinderGeometry(0.008, 0.01, 0.24, 5));
  const antherGeo = trackGeo(bag, new THREE.SphereGeometry(0.018, 6, 5));
  const pistilGeo = trackGeo(bag, new THREE.CylinderGeometry(0.022, 0.036, 0.26, 7));

  const tulipLeafGeo = trackGeo(bag, createTulipLeafGeometry());
  const roseLeafletGeo = trackGeo(bag, createRoseLeafletGeometry());
  const eucLeafGeo = trackGeo(bag, createEucalyptusLeafGeometry());

  // Shared botanical materials
  const stemMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x365532,
      roughness: 0.62,
      metalness: 0.0,
    })
  );

  const sepalMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x2f532d,
      roughness: 0.56,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const roseLeafMat = trackMat(
    bag,
    new THREE.MeshPhysicalMaterial({
      map: roseLeafTex,
      roughness: 0.36,
      metalness: 0.0,
      clearcoat: 0.32,
      clearcoatRoughness: 0.38,
      bumpMap: petalBump,
      bumpScale: 0.012,
      side: THREE.DoubleSide,
    })
  );

  const tulipLeafMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      map: tulipLeafTex,
      roughness: 0.52,
      metalness: 0.0,
      bumpMap: petalBump,
      bumpScale: 0.009,
      side: THREE.DoubleSide,
    })
  );

  const eucLeafMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      map: eucLeafTex,
      roughness: 0.78,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
  );

  const dewdropMat = trackMat(
    bag,
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.0,
      ior: 1.333,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.62 : 1.0,
      thickness: 0.09,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
    })
  );

  const goldenStamenMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0xe3b84b,
      roughness: 0.6,
      metalness: 0.0,
    })
  );

  const pistilMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x94b855,
      roughness: 0.5,
      metalness: 0.0,
    })
  );

  const gypsoMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0xfff8f0,
      roughness: 0.65,
      metalness: 0.0,
      emissive: 0x3b2a26,
      emissiveIntensity: 0.12,
    })
  );

  // Build rose material sets (3 stages per palette for rich inner-to-outer color depth)
  const roseMaterialSets = theme.rosePalettes.map((pal: RosePalette) => {
    const mkStage = (stageName: 'inner' | 'mid' | 'outer', sheenIntensity: number) => {
      const map = trackTex(bag, createRosePetalColorMap(pal, stageName, maxAnisotropy));
      return trackMat(
        bag,
        new THREE.MeshPhysicalMaterial({
          map,
          bumpMap: petalBump,
          bumpScale: 0.014,
          roughnessMap: velvetRough,
          roughness: 0.86,
          metalness: 0.0,
          sheen: sheenIntensity,
          sheenRoughness: 0.58,
          sheenColor: new THREE.Color(pal.sheen),
          side: THREE.DoubleSide,
        })
      );
    };
    return [mkStage('inner', 0.45), mkStage('mid', 0.65), mkStage('outer', 0.75)];
  });

  // Build tulip material sets
  const tulipMaterials = theme.tulipPalettes.map((pal: TulipPalette) => {
    const map = trackTex(bag, createTulipTepalColorMap(pal, maxAnisotropy));
    return trackMat(
      bag,
      new THREE.MeshPhysicalMaterial({
        map,
        bumpMap: petalBump,
        bumpScale: 0.011,
        roughnessMap: velvetRough,
        roughness: 0.58,
        metalness: 0.0,
        sheen: 0.35,
        sheenRoughness: 0.42,
        sheenColor: new THREE.Color(pal.tip),
        side: THREE.DoubleSide,
      })
    );
  });

  // Helper to construct a single 38-petal sculpted rose with calyx and dewdrops
  function createRoseBloom(paletteIdx: number, bloomScale: number, addDew: boolean): THREE.Group {
    const rose = new THREE.Group();
    const matSet = roseMaterialSets[paletteIdx % roseMaterialSets.length];

    // Receptacle base
    const rec = new THREE.Mesh(receptacleGeo, sepalMat);
    rec.position.y = -0.06;
    rose.add(rec);

    // 38 individually curved petals arranged in golden-angle spiral phyllotaxis (~137.5°)
    const petalCount = 38;
    for (let i = 0; i < petalCount; i++) {
      const t = i / (petalCount - 1); // 0 = innermost bud, 1 = outermost guard petal
      const angle = i * GOLDEN_ANGLE + (rand() - 0.5) * 0.06;

      let stageGeoIdx = 0;
      let matIdx = 0;
      if (t < 0.24) {
        stageGeoIdx = 0;
        matIdx = 0;
      } else if (t < 0.5) {
        stageGeoIdx = 1;
        matIdx = 1;
      } else if (t < 0.76) {
        stageGeoIdx = 2;
        matIdx = 1;
      } else {
        stageGeoIdx = 3;
        matIdx = 2;
      }

      const petal = new THREE.Mesh(rosePetalGeos[stageGeoIdx], matSet[matIdx]);
      const radius = 0.022 + Math.pow(t, 1.38) * 0.215;
      const yLift = 0.12 - Math.pow(t, 1.15) * 0.14 + (rand() - 0.5) * 0.01;

      petal.position.set(Math.sin(angle) * radius, yLift, Math.cos(angle) * radius);
      petal.rotation.order = 'YXZ';
      petal.rotation.y = angle + Math.PI; // concave face turns inward toward bloom center
      // Tight upright inner cone opening gracefully to lush cupped outer guard petals
      petal.rotation.x = -(0.12 + Math.pow(t, 1.2) * 1.04) + (rand() - 0.5) * 0.04;
      petal.rotation.z = (rand() - 0.5) * 0.07;

      const s = (0.56 + Math.pow(t, 0.88) * 0.38) * (0.96 + rand() * 0.08);
      petal.scale.set(s, s * (0.96 + t * 0.1), s);
      petal.castShadow = !isSoftwareGl && i > 20;
      petal.receiveShadow = !isSoftwareGl;
      rose.add(petal);

      // Add glistening optical dewdrop on select outer guard petals
      if (addDew && (i === 31 || i === 36)) {
        const drop = new THREE.Mesh(dewdropGeo, dewdropMat);
        drop.position.set((rand() - 0.5) * 0.12, 0.34 + rand() * 0.14, -0.055);
        petal.add(drop);
      }
    }

    // 5 curved calyx sepals tucked below outer petals
    for (let s = 0; s < 5; s++) {
      const sepal = new THREE.Mesh(sepalGeo, sepalMat);
      sepal.rotation.y = (s / 5) * Math.PI * 2 + 0.25;
      sepal.position.y = -0.04;
      sepal.scale.setScalar(0.76);
      rose.add(sepal);
    }

    rose.scale.setScalar(bloomScale);
    return rose;
  }

  // Helper to construct a single 6-tepal flame-gradient tulip
  function createTulipBloom(paletteIdx: number, bloomScale: number): THREE.Group {
    const tulip = new THREE.Group();
    const mat = tulipMaterials[paletteIdx % tulipMaterials.length];

    // Inner whorl (3 tepals)
    for (let i = 0; i < 3; i++) {
      const tepal = new THREE.Mesh(tulipInnerGeo, mat);
      const ang = (i / 3) * Math.PI * 2;
      tepal.rotation.order = 'YXZ';
      tepal.rotation.y = ang;
      tepal.rotation.x = 0.06 + (rand() - 0.5) * 0.025;
      tepal.castShadow = !isSoftwareGl;
      tepal.receiveShadow = !isSoftwareGl;
      tulip.add(tepal);
    }

    // Outer whorl (3 tepals staggered 60°)
    for (let i = 0; i < 3; i++) {
      const tepal = new THREE.Mesh(tulipOuterGeo, mat);
      const ang = (i / 3) * Math.PI * 2 + Math.PI / 3;
      tepal.rotation.order = 'YXZ';
      tepal.rotation.y = ang;
      tepal.rotation.x = 0.11 + (rand() - 0.5) * 0.03;
      tepal.castShadow = !isSoftwareGl;
      tepal.receiveShadow = !isSoftwareGl;
      tulip.add(tepal);
    }

    // Golden-green center pistil + 6 stamens nestled inside cup
    const pistil = new THREE.Mesh(pistilGeo, pistilMat);
    pistil.position.y = 0.22;
    tulip.add(pistil);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const st = new THREE.Mesh(stamenStemGeo, goldenStamenMat);
      st.position.set(Math.sin(a) * 0.075, 0.2, Math.cos(a) * 0.075);
      st.rotation.z = -Math.sin(a) * 0.22;
      st.rotation.x = Math.cos(a) * 0.22;
      tulip.add(st);

      const anther = new THREE.Mesh(antherGeo, goldenStamenMat);
      anther.position.set(Math.sin(a) * 0.105, 0.31, Math.cos(a) * 0.105);
      tulip.add(anther);
    }

    tulip.scale.setScalar(bloomScale);
    return tulip;
  }

  // Helper to create curved organic stem routed tightly inside the paper cone
  const waistY = -0.35;
  function createStemToBase(headPos: THREE.Vector3, baseX: number, baseZ: number, radius = 0.04): THREE.Mesh {
    const mid = new THREE.Vector3(
      headPos.x * 0.42,
      THREE.MathUtils.lerp(headPos.y, waistY, 0.56),
      headPos.z * 0.42
    );
    const waist = new THREE.Vector3(baseX * 0.68, waistY, baseZ * 0.68);
    const tail = new THREE.Vector3(baseX * 1.18, -2.42 - rand() * 0.32, baseZ * 1.18);
    const curve = new THREE.CatmullRomCurve3([headPos.clone(), mid, waist, tail]);
    const geo = trackGeo(bag, new THREE.TubeGeometry(curve, 14, radius, 6, false));
    const mesh = new THREE.Mesh(geo, stemMat);
    mesh.castShadow = !isSoftwareGl;
    return mesh;
  }

  const bloomsGroup = new THREE.Group();
  bloomsGroup.name = 'Blooms';
  root.add(bloomsGroup);

  // ---------------------------------------------------------------------------
  // 12 SCULPTED ROSES (cohesive rounded dome nestled cleanly inside wrap rim)
  // ---------------------------------------------------------------------------
  const rosePlacements: Array<{ x: number; y: number; z: number; rx: number; rz: number; scale: number; pal: number; dew: boolean }> = [
    // Center crown trio
    { x: 0.0, y: 2.66, z: 0.06, rx: 0.08, rz: -0.04, scale: 0.94, pal: 0, dew: true },
    { x: -0.56, y: 2.46, z: 0.46, rx: 0.24, rz: 0.22, scale: 0.88, pal: 2, dew: true },
    { x: 0.58, y: 2.44, z: 0.42, rx: 0.22, rz: -0.24, scale: 0.9, pal: 1, dew: false },
    // Inner-mid ring
    { x: -0.14, y: 2.42, z: -0.56, rx: -0.26, rz: 0.1, scale: 0.88, pal: 3, dew: true },
    { x: 0.54, y: 2.34, z: -0.44, rx: -0.22, rz: -0.26, scale: 0.86, pal: 2, dew: false },
    { x: -0.64, y: 2.32, z: -0.32, rx: -0.18, rz: 0.28, scale: 0.86, pal: 0, dew: true },
    // Outer lush ring (tilted gently outward, kept well inside the paper cone)
    { x: 0.04, y: 2.08, z: 0.98, rx: 0.36, rz: -0.04, scale: 0.92, pal: 1, dew: true },
    { x: -0.88, y: 2.04, z: 0.62, rx: 0.28, rz: 0.34, scale: 0.84, pal: 3, dew: false },
    { x: 0.92, y: 2.06, z: 0.56, rx: 0.26, rz: -0.34, scale: 0.86, pal: 0, dew: true },
    { x: 0.88, y: 2.02, z: -0.54, rx: -0.24, rz: -0.32, scale: 0.84, pal: 3, dew: false },
    { x: -0.86, y: 2.0, z: -0.62, rx: -0.26, rz: 0.32, scale: 0.82, pal: 2, dew: false },
    { x: 0.06, y: 2.02, z: -0.96, rx: -0.36, rz: -0.03, scale: 0.9, pal: 1, dew: true },
  ];

  rosePlacements.forEach((p, idx) => {
    const rose = createRoseBloom(p.pal, p.scale, p.dew);
    rose.position.set(p.x, p.y, p.z);
    rose.rotation.order = 'YXZ';
    rose.rotation.y = idx * 0.9;
    rose.rotation.x = p.rx;
    rose.rotation.z = p.rz;
    bloomsGroup.add(rose);

    const stem = createStemToBase(new THREE.Vector3(p.x, p.y - 0.04, p.z), p.x * 0.18, p.z * 0.18, 0.04);
    bloomsGroup.add(stem);
  });

  // ---------------------------------------------------------------------------
  // 13 FLAME-GRADIENT TULIPS (gracefully upright fan nestled within the dome)
  // ---------------------------------------------------------------------------
  const tulipCount = 13;
  for (let i = 0; i < tulipCount; i++) {
    const ring = i < 4 ? 0 : 1;
    const angle = ring === 0 ? (i / 4) * Math.PI * 2 + 0.62 : ((i - 4) / 9) * Math.PI * 2 + 0.24;
    const radius = ring === 0 ? 0.56 + rand() * 0.14 : 1.0 + rand() * 0.22;
    const y = ring === 0 ? 2.58 + rand() * 0.18 : 2.12 + rand() * 0.24;

    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;

    const tulip = createTulipBloom(i % 4, 0.64 + rand() * 0.12);
    tulip.position.set(x, y, z);

    // Orient tulip gently outward (upward vertical bias of 2.45 keeps blooms upright inside the wrap)
    const outward = new THREE.Vector3(x * 0.92, ring === 0 ? 3.2 : 2.35, z * 0.92).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outward);
    tulip.quaternion.copy(quat);
    tulip.rotateY(rand() * Math.PI * 2);
    bloomsGroup.add(tulip);

    const stem = createStemToBase(new THREE.Vector3(x, y, z), x * 0.18, z * 0.18, 0.036);
    bloomsGroup.add(stem);
  }

  // ---------------------------------------------------------------------------
  // BOTANICAL FILLERS: Kept strictly inside the tissue/kraft cone envelope
  // ---------------------------------------------------------------------------
  const foliageGroup = new THREE.Group();
  foliageGroup.name = 'Foliage';
  root.add(foliageGroup);

  // Broad arching tulip leaves rising inside the paper cone to peek at the collar rim
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    const leaf = new THREE.Mesh(tulipLeafGeo, tulipLeafMat);
    const r = 0.28 + rand() * 0.14;
    leaf.position.set(Math.sin(ang) * r, 0.35 + rand() * 0.2, Math.cos(ang) * r);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = ang;
    leaf.rotation.x = 0.16 + rand() * 0.12;
    leaf.scale.set(0.68 + rand() * 0.16, 0.78 + rand() * 0.18, 0.52);
    leaf.castShadow = !isSoftwareGl;
    foliageGroup.add(leaf);
  }

  // Glossy compound rose foliage clusters nestled right under the outer blooms
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.22;
    const cluster = new THREE.Group();
    const r = 0.78 + rand() * 0.28;
    cluster.position.set(Math.sin(ang) * r, 1.72 + rand() * 0.32, Math.cos(ang) * r);
    cluster.rotation.order = 'YXZ';
    cluster.rotation.y = ang;
    cluster.rotation.x = 0.12 + rand() * 0.22;

    const mainLeaflet = new THREE.Mesh(roseLeafletGeo, roseLeafMat);
    mainLeaflet.scale.setScalar(0.84);
    cluster.add(mainLeaflet);

    const leftLeaflet = new THREE.Mesh(roseLeafletGeo, roseLeafMat);
    leftLeaflet.position.set(-0.07, -0.02, 0.06);
    leftLeaflet.rotation.y = -0.78;
    leftLeaflet.scale.setScalar(0.62);
    cluster.add(leftLeaflet);

    const rightLeaflet = new THREE.Mesh(roseLeafletGeo, roseLeafMat);
    rightLeaflet.position.set(0.07, -0.02, 0.06);
    rightLeaflet.rotation.y = 0.78;
    rightLeaflet.scale.setScalar(0.62);
    cluster.add(rightLeaflet);

    foliageGroup.add(cluster);
  }

  // Eucalyptus sprigs emerging gracefully upward from inside the bloom dome
  const eucSprigCount = 9;
  for (let s = 0; s < eucSprigCount; s++) {
    const ang = (s / eucSprigCount) * Math.PI * 2 + 0.35;
    const sprig = new THREE.Group();
    const p0 = new THREE.Vector3(Math.sin(ang) * 0.22, 0.35, Math.cos(ang) * 0.22);
    const p1 = new THREE.Vector3(Math.sin(ang) * 0.74, 1.65, Math.cos(ang) * 0.74);
    const p2 = new THREE.Vector3(Math.sin(ang + 0.1) * 1.48, 2.95 + rand() * 0.38, Math.cos(ang + 0.1) * 1.48);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    const branchGeo = trackGeo(bag, new THREE.TubeGeometry(curve, 10, 0.014, 5, false));
    sprig.add(new THREE.Mesh(branchGeo, eucLeafMat));

    const leafPairs = 5;
    for (let k = 1; k <= leafPairs; k++) {
      const t = 0.48 + (k / leafPairs) * 0.5;
      const pt = curve.getPointAt(t);
      const scale = 0.8 - (k / leafPairs) * 0.26;
      for (const side of [-1, 1]) {
        const coin = new THREE.Mesh(eucLeafGeo, eucLeafMat);
        coin.position.copy(pt);
        coin.position.x += Math.cos(ang) * side * 0.1 * scale;
        coin.position.z -= Math.sin(ang) * side * 0.1 * scale;
        coin.rotation.set(rand() * 0.45 - 0.22, ang + side * 0.65, side * 0.4);
        coin.scale.setScalar(scale);
        sprig.add(coin);
      }
    }
    foliageGroup.add(sprig);
  }

  // Airy Baby's Breath (Gypsophila) clusters tucked around and just above the dome
  const gypsoFloretGeo = trackGeo(bag, new THREE.IcosahedronGeometry(0.04, 0));
  const gypsoPositions: THREE.Vector3[] = [];
  const twigGroup = new THREE.Group();
  const gypsoSprayCount = 16;
  for (let i = 0; i < gypsoSprayCount; i++) {
    const ang = (i / gypsoSprayCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const rad = 0.68 + rand() * 0.64;
    const topY = 2.28 + rand() * 0.72;
    const center = new THREE.Vector3(Math.sin(ang) * rad, topY, Math.cos(ang) * rad);
    const stemBase = new THREE.Vector3(Math.sin(ang) * 0.2, 0.3, Math.cos(ang) * 0.2);
    const stemCurve = new THREE.CatmullRomCurve3([
      stemBase,
      new THREE.Vector3(center.x * 0.48, topY * 0.58, center.z * 0.48),
      center,
    ]);
    const twigGeo = trackGeo(bag, new THREE.TubeGeometry(stemCurve, 6, 0.008, 4, false));
    twigGroup.add(new THREE.Mesh(twigGeo, sepalMat));

    const clusterFlorets = 11;
    for (let f = 0; f < clusterFlorets; f++) {
      gypsoPositions.push(
        new THREE.Vector3(
          center.x + (rand() - 0.5) * 0.38,
          center.y + (rand() - 0.5) * 0.28,
          center.z + (rand() - 0.5) * 0.38
        )
      );
    }
  }
  foliageGroup.add(twigGroup);

  const gypsoInstanced = new THREE.InstancedMesh(gypsoFloretGeo, gypsoMat, gypsoPositions.length);
  const dummy = new THREE.Object3D();
  gypsoPositions.forEach((pos, idx) => {
    dummy.position.copy(pos);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.setScalar(0.64 + rand() * 0.66);
    dummy.updateMatrix();
    gypsoInstanced.setMatrixAt(idx, dummy.matrix);
  });
  gypsoInstanced.instanceMatrix.needsUpdate = true;
  gypsoInstanced.computeBoundingSphere();
  foliageGroup.add(gypsoInstanced);

  // ---------------------------------------------------------------------------
  // ARTISANAL WRAPPING PAPER, BLUSH TISSUE & CRIMSON SATIN RIBBON BOW
  // ---------------------------------------------------------------------------
  const wrapGroup = new THREE.Group();
  wrapGroup.name = 'WrappingPaper';
  root.add(wrapGroup);

  const kraftMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      map: kraftTex,
      roughness: 0.9,
      metalness: 0.0,
      bumpMap: petalBump,
      bumpScale: 0.008,
      side: THREE.DoubleSide,
    })
  );

  const tissueMat = trackMat(
    bag,
    new THREE.MeshPhysicalMaterial({
      map: tissueTex,
      roughness: 0.78,
      metalness: 0.0,
      transparent: true,
      opacity: 0.94,
      sheen: 0.25,
      sheenColor: new THREE.Color(0xffffff),
      side: THREE.DoubleSide,
    })
  );

  const tissueAccentMat = trackMat(
    bag,
    new THREE.MeshPhysicalMaterial({
      map: tissueAccentTex,
      roughness: 0.82,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    })
  );

  // Inner ruffled blush tissue collar cradling the entire dome generously
  for (let i = 0; i < 4; i++) {
    const tGeo = trackGeo(
      bag,
      createWrappingSheetGeometry(Math.PI * 0.78, 2.58 + (i % 2) * 0.2, 0.4, 2.18, 7, 0.12, 0.44)
    );
    const tMesh = new THREE.Mesh(tGeo, i % 2 === 0 ? tissueMat : tissueAccentMat);
    tMesh.position.y = waistY + 0.04;
    tMesh.rotation.y = (i / 4) * Math.PI * 2 + 0.38;
    tMesh.castShadow = !isSoftwareGl;
    tMesh.receiveShadow = !isSoftwareGl;
    wrapGroup.add(tMesh);
  }

  // Outer layered kraft wrapping sheets flaring cleanly outside the tissue & blooms
  const kraftLayers = [
    // Tall dramatic back wing 1
    { rot: Math.PI - 0.36, arc: Math.PI * 0.86, h: 3.35, bR: 0.43, tR: 2.58, pleats: 5, pd: 0.14, peak: 0.78 },
    // Tall dramatic back wing 2
    { rot: Math.PI + 0.42, arc: Math.PI * 0.84, h: 3.18, bR: 0.45, tR: 2.52, pleats: 4, pd: 0.12, peak: 0.64 },
    // Side embrace left
    { rot: -1.45, arc: Math.PI * 0.8, h: 2.62, bR: 0.43, tR: 2.38, pleats: 5, pd: 0.11, peak: 0.42 },
    // Side embrace right
    { rot: 1.48, arc: Math.PI * 0.8, h: 2.58, bR: 0.43, tR: 2.4, pleats: 5, pd: 0.11, peak: 0.44 },
    // Lower front cross-fold left (frames the front blooms cleanly without blocking faces)
    { rot: -0.45, arc: Math.PI * 0.74, h: 1.98, bR: 0.42, tR: 1.96, pleats: 4, pd: 0.08, peak: 0.24 },
    // Lower front cross-fold right
    { rot: 0.48, arc: Math.PI * 0.72, h: 1.92, bR: 0.45, tR: 1.92, pleats: 4, pd: 0.08, peak: 0.22 },
  ];

  kraftLayers.forEach((cfg) => {
    const geo = trackGeo(
      bag,
      createWrappingSheetGeometry(cfg.arc, cfg.h, cfg.bR, cfg.tR, cfg.pleats, cfg.pd, cfg.peak)
    );
    const mesh = new THREE.Mesh(geo, kraftMat);
    mesh.position.y = waistY;
    mesh.rotation.y = cfg.rot;
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    wrapGroup.add(mesh);
  });

  // Lower flared kraft skirt wrapping down around the gathered stems
  const skirtGeo = trackGeo(bag, new THREE.CylinderGeometry(0.41, 0.86, 1.38, 22, 4, true));
  const skirtPos = skirtGeo.attributes.position;
  for (let i = 0; i < skirtPos.count; i++) {
    const x = skirtPos.getX(i);
    const y = skirtPos.getY(i);
    const z = skirtPos.getZ(i);
    const ang = Math.atan2(x, z);
    const normBottom = THREE.MathUtils.clamp((0.69 - y) / 1.38, 0, 1);
    const pleat = Math.sin(ang * 7) * 0.065 * normBottom;
    const scale = 1 + pleat;
    skirtPos.setXYZ(i, x * scale, y, z * scale);
  }
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, kraftMat);
  skirtMesh.position.y = waistY - 0.68;
  skirtMesh.castShadow = !isSoftwareGl;
  skirtMesh.receiveShadow = !isSoftwareGl;
  wrapGroup.add(skirtMesh);

  // Subtle satin ribbon material
  const ribbonMat = trackMat(
    bag,
    new THREE.MeshPhysicalMaterial({
      map: ribbonTex,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      sheen: 0.85,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(theme.ribbonSheen),
      side: THREE.DoubleSide,
    })
  );

  // Waist band collar around the cinched paper
  const bandGeo = trackGeo(bag, new THREE.CylinderGeometry(0.445, 0.465, 0.28, 32, 1, true));
  const bandMesh = new THREE.Mesh(bandGeo, ribbonMat);
  bandMesh.position.y = waistY - 0.02;
  wrapGroup.add(bandMesh);

  // Sculpted bow mounted on the front face (+Z) of the cinched waist
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, waistY - 0.02, 0.465);
  wrapGroup.add(bowGroup);

  // Central pinched satin knot
  const knotGeo = trackGeo(bag, new THREE.BoxGeometry(0.21, 0.22, 0.14, 4, 4, 4));
  const kPos = knotGeo.attributes.position;
  for (let i = 0; i < kPos.count; i++) {
    const x = kPos.getX(i);
    const y = kPos.getY(i);
    const z = kPos.getZ(i);
    const round = 1 - 0.18 * (x * x + y * y) * 14;
    kPos.setXYZ(i, x * (0.85 + 0.15 * Math.cos(y * 12)), y * 0.96, z * Math.max(0.75, round));
  }
  knotGeo.computeVertexNormals();
  const knotMesh = new THREE.Mesh(knotGeo, ribbonMat);
  knotMesh.position.z = 0.03;
  bowGroup.add(knotMesh);

  // Lush left & right bow loops
  for (const side of [-1, 1]) {
    const loopGeo = trackGeo(
      bag,
      createRibbonStripGeometry(
        [
          new THREE.Vector3(0, 0.02, 0.04),
          new THREE.Vector3(side * 0.42, 0.28, 0.2),
          new THREE.Vector3(side * 0.72, 0.12, 0.08),
          new THREE.Vector3(side * 0.56, -0.18, -0.05),
          new THREE.Vector3(0, -0.04, 0.01),
        ],
        (t) => 0.12 + Math.sin(t * Math.PI) * 0.18
      )
    );
    const loopMesh = new THREE.Mesh(loopGeo, ribbonMat);
    loopMesh.castShadow = !isSoftwareGl;
    bowGroup.add(loopMesh);

    // Secondary smaller stacked inner loop for couture volume
    const innerLoopGeo = trackGeo(
      bag,
      createRibbonStripGeometry(
        [
          new THREE.Vector3(0, 0.0, 0.06),
          new THREE.Vector3(side * 0.28, 0.16, 0.22),
          new THREE.Vector3(side * 0.46, 0.02, 0.14),
          new THREE.Vector3(0, -0.02, 0.05),
        ],
        (t) => 0.09 + Math.sin(t * Math.PI) * 0.12
      )
    );
    bowGroup.add(new THREE.Mesh(innerLoopGeo, ribbonMat));

    // Gracefully draping forked swallowtail ribbon tail
    const tailGeo = trackGeo(
      bag,
      createRibbonStripGeometry(
        [
          new THREE.Vector3(side * 0.05, -0.06, 0.04),
          new THREE.Vector3(side * 0.26, -0.58, 0.24),
          new THREE.Vector3(side * 0.34, -1.24, 0.18),
          new THREE.Vector3(side * 0.52, -1.86, 0.04),
        ],
        (t) => 0.17 + t * 0.06
      )
    );
    const tailMesh = new THREE.Mesh(tailGeo, ribbonMat);
    tailMesh.castShadow = !isSoftwareGl;
    bowGroup.add(tailMesh);
  }

  return { group: root, bag };
}

/**
 * Gently cupped floating rose petal geometry for ambient drifting petals.
 */
export function createFloatingPetalGeometry(): THREE.BufferGeometry {
  const segU = 5;
  const segV = 6;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const hw = 0.09 * Math.sin(Math.pow(v, 0.72) * Math.PI);
    const y = (v - 0.5) * 0.22;
    for (let iu = 0; iu <= segU; iu++) {
      const uNorm = iu / segU;
      const u = (uNorm - 0.5) * 2;
      const x = u * hw;
      const z = Math.sin(v * Math.PI) * 0.045 - (1 - u * u) * 0.032;
      verts.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
