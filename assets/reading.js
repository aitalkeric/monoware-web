const reading = document.querySelector("#reading");
const turnPage = document.querySelector("#turn-page");

const lines = [
  "让今天慢一点，也没关系。",
  "出门的时候，记得听听风。",
  "不用等到周末，才做一件喜欢的事。",
  "有些路熟了，也还可以慢慢走。",
  "把没说完的话，留给下一次见面。",
  "在窗边发一会儿呆，天就暗下来了。",
];

let currentPage = 0;
turnPage.hidden = false;
turnPage.addEventListener("click", () => {
  const step = 1 + Math.floor(Math.random() * (lines.length - 1));
  currentPage = (currentPage + step) % lines.length;
  reading.textContent = `「${lines[currentPage]}」`;
});
