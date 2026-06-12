var KEYS = {};
var JUST = {};

document.addEventListener('keydown', function(e) {
  if (!KEYS[e.key]) JUST[e.key] = true;
  KEYS[e.key] = true;
  if ([' ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','d','D','h','H'].indexOf(e.key) !== -1) {
    e.preventDefault();
  }
});
document.addEventListener('keyup', function(e) {
  KEYS[e.key] = false;
});

function popKey(k) {
  var v = JUST[k] === true;
  JUST[k] = false;
  return v;
}
function clearJust() {
  JUST = {};
}
