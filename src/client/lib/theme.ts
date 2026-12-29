import { useEffect } from "react";

/** Colours the browser bar like the green table, on the screens that start with it. */
export function useGreenBrowserBar() {
  useEffect(() => {
    const tags = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const before = tags.map((tag) => tag.content);
    for (const tag of tags) tag.content = tag.media.includes("dark") ? "#0a4133" : "#0b5a46";
    return () => {
      tags.forEach((tag, index) => {
        tag.content = before[index] ?? tag.content;
      });
    };
  }, []);
}
