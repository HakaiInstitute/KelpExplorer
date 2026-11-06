/** Fetch an image as a data URL, so html2canvas can draw it inside an SVG. */
export const fetchDataUrl = async (url) => {
  const blob = await (await fetch(url, { mode: 'cors' })).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};
