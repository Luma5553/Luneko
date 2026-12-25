"use strict";
// Keep the next player in place: reparenting a live iframe reloads the widget.
let blend = null,
  blendFailed = -1,
  autoAdvance = false;
function blendTarget() { if(room?.following)return null;
  if (upNext) return upNext.track;
  if (radio) return radio.future[0];
  if (state.repeat === 2) return null;
  const sequence =
    playingSet?.songs ||
    (playingLikes ? likes.filter((t) => !t.collection) : tracks);
  if (state.shuffle && sequence.length > 1) {
    if (blend?.random && sequence.includes(blend.track)) return blend.track;
    return sequence[
      (sequence.indexOf(current) +
        1 +
        Math.floor(Math.random() * (sequence.length - 1))) %
        sequence.length
    ];
  }
  const i = sequence.indexOf(current);
  return sequence[i + 1] || (state.repeat === 1 ? sequence[0] : null);
}
const widgetFrames = new WeakMap();
function setLevel(a, w, level, weight = 1) {
  const gain = (Math.min(100, Math.max(0, level)) / 100) ** 2 * weight * ((a && a===audio)||(w && w===widget)?resumeGain:1);
  if (a) a.volume = gain;
  if (w) {
    widgetFrames
      .get(w)
      ?.contentWindow?.postMessage(
        { kind: "luma-level", value: gain },
        "https://w.soundcloud.com",
      );
    w.setVolume(Math.ceil(gain * 100));
  }
}
function mixLevels(p) {
  if (p !== blend || !p.audible) return;
  const elapsed = (performance.now() - p.begin) / p.span;
  const f = Math.min(1, Math.max(0, elapsed));
  setLevel(audio, widget, state.volume, 1 - f);
  setLevel(p.audio, p.widget, state.volume, f);
  if (f >= 1) {
    clearInterval(p.timer);
    if (!autoAdvance && playing && p.track === blendTarget()) finished();
    else stopBlend();
  }
}
function stopBlend() {
  const p = blend;
  if (!p) return;
  blend = null;
  clearInterval(p.timer);
  if (p.audio) {
    window.lumaFX?.drop(p.audio);
    p.audio.pause();
    p.audio.removeAttribute("src");
    p.audio.load();
  }
  if (p.widget) p.widget.pause();
  p.frame?.remove();
  if (p.audible) setLevel(audio, widget, state.volume);
}
function takeBlend(t) {
  const p = blend;
  if (!p || !autoAdvance || p.track !== t || !p.audible) {
    stopBlend();
    return null;
  }
  blend = null;
  clearInterval(p.timer);
  if (p.frame) {
    p.frame.hidden = false;
    for (const k of ["READY", "ERROR", "PLAY_PROGRESS", "FINISH", "PAUSE"])
      p.widget.unbind(SC.Widget.Events[k]);
  }
  setLevel(p.audio, p.widget, state.volume);
  return p;
}
function widgetUrl(t) {
  // Older imported mixes used sc-<UUID>, which is not a SoundCloud track ID.
  return /^sc-\d+$/.test(t.id)
    ? "https://api.soundcloud.com/tracks/" + t.id.slice(3)
    : t.url;
}
function maybeBlend() {
  if (
    !state.blend ||
    !playing ||
    waiting ||
    !current?.duration ||
    blendFailed === epoch ||
    autoAdvance
  )
    return;
  const remaining = (current.duration - pos) / state.rate;
  const span = Math.min(
    state.fadeSeconds * 1000,
    (current.duration / state.rate) * 0.4,
  );
  if (remaining > span + 11000 || remaining <= 0) return;
  const target = blendTarget();
  if (blend && target !== blend.track) stopBlend();
  if (
    !target ||
    target.pending ||
    sameTrack(target, current) ||
    (target.duration && target.duration < 3000) ||
    (radio && blocked(target))
  )
    return;
  if (!blend) {
    const p = (blend = {
      track: target,
      random: state.shuffle && !radio && !upNext,
      pos: 0,
    });
    function fail() {
      if (blend !== p) return;
      blendFailed = epoch;
      stopBlend();
    }
    function begin() {
      if (blend !== p || p.audible || !p.started) return;
      if (!playing || blendTarget() !== target) return stopBlend();
      p.audible = true;
      p.span = Math.max(
        150,
        (current.duration - pos) / state.rate - (widget ? 450 : 80),
      );
      p.begin = performance.now();
      p.timer = setInterval(() => mixLevels(p), 50);
    }
    if (target.file) {
      const a = (p.audio = new Audio());
      a.volume = 0;
      a.oncanplay = () => {
        p.ready = true;
      };
      a.onplaying = begin;
      a.onerror = a.onended = fail;
      a.src = "/audio/" + target.file;
    } else if (target.url) {
      api()
        .then(() => {
          if (blend !== p) return;
          const f = (p.frame = frame(widgetUrl(target), $("frame")));
          f.hidden = true;
          const w = (p.widget = SC.Widget(f)),
            E = SC.Widget.Events;
          widgetFrames.set(w, f);
          w.bind(E.READY, () => {
            if (blend === p) {
              setLevel(null, w, 0);
                syncStudio();
              p.ready = true;
            }
          });
          w.bind(E.PLAY_PROGRESS, (e) => {
            if (blend === p && e.currentPosition > 0) {
              p.pos = e.currentPosition;
              begin();
            }
          });
          w.bind(E.ERROR, fail);
          w.bind(E.FINISH, fail);
          w.bind(E.PAUSE, () => {
            if (p.audible) fail();
          });
        })
        .catch(fail);
    } else fail();
  }
  const p = blend;
  if (
    !p?.ready ||
    p.started ||
    remaining >
      Math.min(span, ((target.duration || Infinity) / state.rate) * 0.4)
  )
    return;
  p.started = true;
  if (p.audio) {
    p.audio.preservesPitch = state.rate === 1;
    p.audio.playbackRate = state.rate;
    window.lumaFX?.connect(p.audio);
    p.audio.play().catch(() => {
      if (blend === p) {
        blendFailed = epoch;
        stopBlend();
      }
    });
  } else {
    p.frame.contentWindow.postMessage(
      { kind: "luma-tempo", value: state.rate },
      "https://w.soundcloud.com",
    );
    setLevel(null, p.widget, 0);
    p.widget.play();
  }
}

