// Constant code only: never interpolate request data into this early script.
// CSS handles system preference changes even when JavaScript is unavailable.
export const themeBootstrap = `try{var t=localStorage.getItem("suomihaku-theme-v1");document.documentElement.dataset.theme=t==="light"||t==="dark"?t:"system"}catch{}`;
