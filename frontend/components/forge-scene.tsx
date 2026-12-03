"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export function ForgeScene({ className = "" }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 0, 9.2);

    const rootGroup = new THREE.Group();
    rootGroup.position.set(2.15, 0.1, 0);
    scene.add(rootGroup);

    // Outer architectural polyhedron wireframe
    const outerGeo = new THREE.IcosahedronGeometry(2.35, 1);
    const outerEdges = new THREE.EdgesGeometry(outerGeo);
    const outerMat = new THREE.LineBasicMaterial({
      color: 0x3b4252,
      transparent: true,
      opacity: 0.52,
    });
    const outerWire = new THREE.LineSegments(outerEdges, outerMat);
    rootGroup.add(outerWire);

    // Inner forge copper core
    const innerGeo = new THREE.OctahedronGeometry(1.18, 0);
    const innerEdges = new THREE.EdgesGeometry(innerGeo);
    const innerMat = new THREE.LineBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.78,
    });
    const innerWire = new THREE.LineSegments(innerEdges, innerMat);
    rootGroup.add(innerWire);

    // Orbiting commit / vector nodes + constellation links
    const nodeCount = 26;
    const nodePositions = new Float32Array(nodeCount * 3);
    const nodeColors = new Float32Array(nodeCount * 3);
    const copper = new THREE.Color(0xf97316);
    const green = new THREE.Color(0x22c55e);
    const bone = new THREE.Color(0xe5e7eb);

    const baseVectors: THREE.Vector3[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / nodeCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 2.6 + (i % 3) * 0.42;
      const v = new THREE.Vector3(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi)
      );
      baseVectors.push(v);
      nodePositions[i * 3] = v.x;
      nodePositions[i * 3 + 1] = v.y;
      nodePositions[i * 3 + 2] = v.z;

      const c = i % 5 === 0 ? green : i % 3 === 0 ? copper : bone;
      nodeColors[i * 3] = c.r;
      nodeColors[i * 3 + 1] = c.g;
      nodeColors[i * 3 + 2] = c.b;
    }

    const nodesGeo = new THREE.BufferGeometry();
    nodesGeo.setAttribute("position", new THREE.BufferAttribute(nodePositions, 3));
    nodesGeo.setAttribute("color", new THREE.BufferAttribute(nodeColors, 3));
    const nodesMat = new THREE.PointsMaterial({
      size: 0.11,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
    });
    const nodesPoints = new THREE.Points(nodesGeo, nodesMat);
    rootGroup.add(nodesPoints);

    // Connect nearby orbital nodes with faint technical links
    const linkPoints: number[] = [];
    for (let i = 0; i < baseVectors.length; i++) {
      for (let j = i + 1; j < baseVectors.length; j++) {
        if (baseVectors[i].distanceTo(baseVectors[j]) < 2.25) {
          linkPoints.push(
            baseVectors[i].x,
            baseVectors[i].y,
            baseVectors[i].z,
            baseVectors[j].x,
            baseVectors[j].y,
            baseVectors[j].z
          );
        }
      }
    }
    const linksGeo = new THREE.BufferGeometry();
    linksGeo.setAttribute("position", new THREE.Float32BufferAttribute(linkPoints, 3));
    const linksMat = new THREE.LineBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.16,
    });
    const linksLines = new THREE.LineSegments(linksGeo, linksMat);
    rootGroup.add(linksLines);

    // Subtle background field particles across entire hero
    const fieldCount = 140;
    const fieldPositions = new Float32Array(fieldCount * 3);
    for (let i = 0; i < fieldCount; i++) {
      fieldPositions[i * 3] = ((i * 73) % 180) / 10 - 9;
      fieldPositions[i * 3 + 1] = ((i * 47) % 110) / 10 - 5.5;
      fieldPositions[i * 3 + 2] = -((i * 31) % 60) / 10 - 1;
    }
    const fieldGeo = new THREE.BufferGeometry();
    fieldGeo.setAttribute("position", new THREE.BufferAttribute(fieldPositions, 3));
    const fieldMat = new THREE.PointsMaterial({
      color: 0x6b7280,
      size: 0.045,
      transparent: true,
      opacity: 0.45,
    });
    const fieldPoints = new THREE.Points(fieldGeo, fieldMat);
    scene.add(fieldPoints);

    // Subtle orbital ring
    const ringGeo = new THREE.TorusGeometry(3.45, 0.008, 8, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2d3340,
      transparent: true,
      opacity: 0.65,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.38;
    ring.rotation.y = Math.PI * 0.12;
    rootGroup.add(ring);

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    function handlePointerMove(e: PointerEvent) {
      const rect = container?.getBoundingClientRect();
      if (!rect) return;
      targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.65;
      targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.45;
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !renderer) return;
      const w = Math.max(1, entry.contentRect.width);
      const h = Math.max(1, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      rootGroup.position.x = w < 900 ? 0 : 2.15;
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    function renderFrame() {
      const elapsed = clock.getElapsedTime();
      if (!prefersReducedMotion) {
        currentX += (targetX - currentX) * 0.04;
        currentY += (targetY - currentY) * 0.04;

        outerWire.rotation.y = elapsed * 0.12 + currentX * 0.6;
        outerWire.rotation.x = elapsed * 0.07 + currentY * 0.6;

        innerWire.rotation.y = -elapsed * 0.22 + currentX * 0.8;
        innerWire.rotation.z = elapsed * 0.15;

        nodesPoints.rotation.y = elapsed * 0.09 + currentX * 0.5;
        linksLines.rotation.y = elapsed * 0.09 + currentX * 0.5;
        ring.rotation.z = elapsed * 0.06;
        fieldPoints.rotation.y = currentX * 0.12;
        fieldPoints.rotation.x = currentY * 0.1;
      }

      renderer?.render(scene, camera);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    }

    renderFrame();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);

      outerGeo.dispose();
      outerEdges.dispose();
      outerMat.dispose();
      innerGeo.dispose();
      innerEdges.dispose();
      innerMat.dispose();
      nodesGeo.dispose();
      nodesMat.dispose();
      linksGeo.dispose();
      linksMat.dispose();
      fieldGeo.dispose();
      fieldMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
}
