// frontend/src/lib/api/content-events.ts
// অ্যাডমিন সাইডে কনটেন্ট পরিবর্তন (যোগ/মোছা/এডিট) হলে ইউজার সাইডের
// live data (subject cards, active subjects) সাথে সাথে হালনাগাদ করে।
// একই ট্যাবে window event, অন্য ট্যাবে localStorage + storage event,
// এবং ট্যাব ফিরলে visibilitychange দিয়ে রিফ্রেশ হয়।

const CONTENT_VERSION_KEY = "examnest-content-version";
export const CONTENT_CHANGED_EVENT = "examnest-content-changed";

// পরিবর্তন ঘোষণা: একই ট্যাবের শোনারা ইভেন্ট পায়, অন্য ট্যাবরা storage event পায়
export function announceContentChange() {
  try {
    window.localStorage.setItem(CONTENT_VERSION_KEY, String(Date.now()));
  } catch {
    // localStorage না থাকলে একই ট্যাবের ইভেন্টই যথেষ্ট
  }
  window.dispatchEvent(new Event(CONTENT_CHANGED_EVENT));
}

// পরিবর্তনের শোনারা: অন্য ট্যাব থেকে storage, একই ট্যাব থেকে event, ট্যাব ফিরে আসলে visibility
export function subscribeToContentChanges(onChange: () => void) {
  let lastSeen = "";
  try {
    lastSeen = window.localStorage.getItem(CONTENT_VERSION_KEY) ?? "";
  } catch {
    lastSeen = "";
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === CONTENT_VERSION_KEY && event.newValue && event.newValue !== lastSeen) {
      lastSeen = event.newValue;
      onChange();
    }
  };
  const handleWindowEvent = () => onChange();
  const handleVisibility = () => {
    if (document.visibilityState === "visible") onChange();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(CONTENT_CHANGED_EVENT, handleWindowEvent);
  document.addEventListener("visibilitychange", handleVisibility);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CONTENT_CHANGED_EVENT, handleWindowEvent);
    document.removeEventListener("visibilitychange", handleVisibility);
  };
}
