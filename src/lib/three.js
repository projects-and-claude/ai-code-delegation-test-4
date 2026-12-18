/**
 * The only module that reads the global THREE object, which the bundled
 * vendor/three/three.min.js script tag in index.html sets up. Every other module imports THREE from here.
 */
export const THREE = window.THREE;
