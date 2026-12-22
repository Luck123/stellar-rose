export const presets = [
  ['星河冰蓝', '#285BDA', '#57CEFF', '#FFD296'],
  ['深海星辰', '#184FD7', '#788FFF', '#FFCD83'],
  ['紫晶幻梦', '#873ADA', '#DE9BFF', '#FFBCAE'],
  ['翡翠极光', '#0DA782', '#7AFFDB', '#FFE1A4'],
  ['绯红之心', '#CB163F', '#FF6886', '#FFC189'],
  ['樱花微光', '#ED78A6', '#FFD3F0', '#FFE5C6'],
  ['月光银白', '#9CB9DD', '#D5F7FF', '#FFF3DD'],
  ['琥珀流金', '#ED882D', '#FFCB70', '#FFF4C3'],
].map(([name, petal, light, edge]) => ({name, petal, light, edge}));

export const defaults = {
  ...presets[0], rim: 65, glass: 80, galaxy: 45, glow: 35, exposure: 40,
  rotate: false, orbit: true, ripples: true, crystals: true,
};

const storageKey = 'stellar-rose.preferences.v1';
export function loadPalette() {
  try {
    const prefs = JSON.parse(localStorage.getItem(storageKey));
    if (prefs && Object.keys(defaults).every(key => typeof prefs[key] === typeof defaults[key])) return prefs;
  } catch { /* Private browsing may block local storage. */ }
  return defaults;
}
export function savePalette(prefs) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(prefs));
    return true;
  } catch { return false; }
}

