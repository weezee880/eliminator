let _ac = null;
function getAC() {
  if (!_ac) _ac = new (window.AudioContext || window.webkitAudioContext)();
  return _ac;
}
function sfx(freq, dur, vol, type, freqEnd) {
  vol  = vol  || 0.1;
  type = type || 'square';
  try {
    var ac = getAC();
    var o  = ac.createOscillator();
    var g  = ac.createGain();
    o.connect(g); g.connect(ac.destination);
    o.type = type;
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (freqEnd) o.frequency.linearRampToValueAtTime(freqEnd, ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.start(ac.currentTime);
    o.stop(ac.currentTime + dur);
  } catch(e) {}
}

var SND = {
  shoot:   function() { sfx(720, 0.05, 0.09); },
  hit:     function() { sfx(280, 0.07, 0.11, 'square', 100); },
  grab:    function() { sfx(160, 0.14, 0.13, 'sawtooth', 90); },
  land:    function() { sfx(440, 0.07, 0.09); },
  catch_:  function() { sfx(880, 0.06, 0.1); sfx(1100, 0.1, 0.1); },
  disrupt: function() { sfx(80,  0.48, 0.28, 'sawtooth', 40); },
  hyper:   function() { sfx(440, 0.05, 0.1); sfx(880, 0.08, 0.1); sfx(1320, 0.12, 0.1); },
  die:     function() { sfx(180, 0.4,  0.22, 'sawtooth', 50); },
  wave:    function() { sfx(440, 0.06, 0.1); sfx(660, 0.06, 0.1); sfx(880, 0.07, 0.1); sfx(1100, 0.13, 0.1); },
  tracers: function() { sfx(200, 0.22, 0.14, 'sawtooth'); }
};
