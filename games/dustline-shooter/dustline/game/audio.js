// PROTOTYPE - NOT FOR PRODUCTION
// Offline Web Audio player for the embedded generated WAVs in audio-data.js.
(function () {
  'use strict';

  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

  class DustAudio {
    constructor({ volume = 0.5 } = {}) {
      this._volume = clamp(volume, 0, 1);
      this._muted = false;
      this._context = null;
      this._master = null;
      this._decoded = new Map();
      this._active = new Set();
      this._maxVoices = 24;
      this._unlocking = null;
    }

    async unlock() {
      if (typeof window === 'undefined') return false;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      try {
        if (!this._context) {
          this._context = new AudioContextClass();
          this._master = this._context.createGain();
          this._master.gain.value = this._muted ? 0 : this._volume;
          this._master.connect(this._context.destination);
        }
        if (this._context.state !== 'running') {
          if (!this._unlocking) {
            this._unlocking = this._context.resume().finally(() => { this._unlocking = null; });
          }
          await this._unlocking;
        }
        return this._context.state === 'running';
      } catch (_) {
        return false;
      }
    }

    play(name, { volume = 1, pan = 0, rate = 1 } = {}) {
      if (typeof window === 'undefined') return false;
      const data = window.DUST_AUDIO_DATA;
      if (this._muted || !data || !Object.prototype.hasOwnProperty.call(data, name)) return false;
      const playVolume = clamp(volume, 0, 2);
      if (playVolume === 0) return false;
      this.unlock().then(async ready => {
        if (!ready || this._muted) return;
        let decoded = this._decoded.get(name);
        if (!decoded) {
          decoded = this._decode(data[name]);
          this._decoded.set(name, decoded);
        }
        try {
          const buffer = await decoded;
          if (this._muted || !buffer || this._context.state !== 'running') return;
          this._playBuffer(buffer, playVolume, pan, rate);
        } catch (_) {
          this._decoded.delete(name);
        }
      });
      return true;
    }

    _decode(encoded) {
      const binary = atob(encoded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return this._context.decodeAudioData(bytes.buffer);
    }

    _playBuffer(buffer, volume, pan, rate) {
      if (this._active.size >= this._maxVoices) {
        const oldest = this._active.values().next().value;
        if (oldest) oldest.stop();
      }
      const source = this._context.createBufferSource();
      const gain = this._context.createGain();
      const panner = this._context.createStereoPanner ? this._context.createStereoPanner() : null;
      source.buffer = buffer;
      source.playbackRate.value = clamp(rate, 0.5, 2);
      gain.gain.value = volume;
      source.connect(gain);
      if (panner) {
        panner.pan.value = clamp(pan, -1, 1);
        gain.connect(panner);
        panner.connect(this._master);
      } else {
        gain.connect(this._master);
      }
      const voice = { stop: () => { try { source.stop(); } catch (_) {} } };
      this._active.add(voice);
      source.onended = () => {
        this._active.delete(voice);
        source.disconnect();
        gain.disconnect();
        if (panner) panner.disconnect();
      };
      source.start();
    }

    setVolume(value) {
      this._volume = clamp(value, 0, 1);
      if (this._master && this._context) {
        const now = this._context.currentTime;
        this._master.gain.cancelScheduledValues(now);
        this._master.gain.setTargetAtTime(this._muted ? 0 : this._volume, now, 0.025);
      }
    }

    setMuted(value) {
      this._muted = Boolean(value);
      if (this._master && this._context) {
        const now = this._context.currentTime;
        this._master.gain.cancelScheduledValues(now);
        this._master.gain.setTargetAtTime(this._muted ? 0 : this._volume, now, 0.01);
      }
    }

    get muted() { return this._muted; }
  }

  window.DustAudio = DustAudio;
})();
