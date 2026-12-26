const form = document.querySelector("form");
const input = document.querySelector("textarea");
window.portfolio.status((text) => {
  document.querySelector("output").textContent = text;
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  window.portfolio.connect(
    input.value,
    document.querySelector("#remember").checked,
  );
  input.value = "";
});
