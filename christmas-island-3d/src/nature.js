import * as THREE from 'three';

// Pine trees are built as instanced meshes: one draw call per tree part instead of
// seven meshes per tree. With an expanded island and a real pine forest this keeps
// phones smooth while still letting every tree carry snow.
export function createPineBatch(scene, { woodMat, snowMat, darkGreen, pineGreen }) {
  const trees = [];
  const tierSpecs = [
    { r: 0.49, h: 0.95, y: 0.74, mat: darkGreen },
    { r: 0.39, h: 0.88, y: 1.25, mat: pineGreen },
    { r: 0.28, h: 0.8, y: 1.72, mat: darkGreen },
  ];

  function add(x, y, z, scale = 1, rotation = 0, slim = 1) {
    trees.push({ x, y, z, scale, rotation, slim });
  }

  function finalize() {
    const count = trees.length;
    if (!count) return;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const groups = [];
    const register = (mesh, casts = true) => {
      mesh.castShadow = casts;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      scene.add(mesh);
      groups.push(mesh);
      return mesh;
    };

    const trunkGeo = new THREE.CylinderGeometry(0.075, 0.11, 0.52, 7);
    trunkGeo.translate(0, 0.25, 0);
    const trunks = register(new THREE.InstancedMesh(trunkGeo, woodMat, count));

    const tierMeshes = tierSpecs.map((tier, index) => {
      const geo = new THREE.ConeGeometry(tier.r, tier.h, 8, 1);
      geo.rotateY(0.2);
      geo.translate(0, tier.y, 0);
      return register(new THREE.InstancedMesh(geo, tier.mat, count), index < 2);
    });
    const capMeshes = tierSpecs.map(tier => {
      const geo = new THREE.ConeGeometry(tier.r * 0.86, tier.h * 0.75, 8, 1);
      geo.rotateY(0.2);
      geo.translate(0, tier.y + tier.h * 0.14, 0);
      return register(new THREE.InstancedMesh(geo, snowMat, count), false);
    });

    trees.forEach((tree, index) => {
      dummy.position.set(tree.x, tree.y, tree.z);
      dummy.rotation.set(0, tree.rotation, 0);
      dummy.scale.set(tree.scale * tree.slim, tree.scale, tree.scale * tree.slim);
      dummy.updateMatrix();
      trunks.setMatrixAt(index, dummy.matrix);
      for (const mesh of tierMeshes) mesh.setMatrixAt(index, dummy.matrix);
      for (const mesh of capMeshes) mesh.setMatrixAt(index, dummy.matrix);

      // A quiet per-tree tint keeps the forest from looking cloned.
      const shade = 0.86 + ((index * 37) % 17) / 100;
      tint.setRGB(shade, shade, shade);
      for (const mesh of tierMeshes) mesh.setColorAt(index, tint);
      const snowShade = 0.94 + ((index * 13) % 7) / 100;
      tint.setRGB(snowShade, snowShade, snowShade);
      for (const mesh of capMeshes) mesh.setColorAt(index, tint);
    });

    for (const mesh of groups) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  return { add, finalize, get count() { return trees.length; } };
}
