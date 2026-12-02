// Whether the device is driven by a mouse or trackpad rather than a finger. Asked at
// the moment of use, in the browser.
export const finePointer = (): boolean => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
