// The file signed in CieSign and shared with this app, put in the verification page's file field as if chosen there
// (SiteActivity.attachSigned replaces the marker with the file in base64 and runs this in the page). Only in UP CIE
// Link's page, and only when the field is there: true once done. The page sends it when the person presses its button.
(function (data) {
  "use strict";
  const input = location.origin === "https://up-cie-link.chainintegrate.it" && document.getElementById("p7m");
  if (!input || input.type !== "file" || !data) return false;
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const list = new DataTransfer();
  list.items.add(new File([bytes], "firmato.p7m", { type: "application/pkcs7-mime" }));
  input.files = list.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
  input.scrollIntoView({ block: "center" });
  return input.files.length === 1;
})("/*DATA*/")
