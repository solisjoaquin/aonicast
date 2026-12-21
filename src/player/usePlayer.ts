import { RefObject, useEffect, useRef, useState } from "react";

const SPEEDS = [1, 1.25, 1.5, 2];

// Starting one episode pauses any other.
let playing: HTMLAudioElement | null = null;

export type Player = {
  audioRef: RefObject<HTMLAudioElement>;
  isPlaying: boolean;
  hasFailed: boolean;
  time: number;
  speed: number;
  toggle: () => void;
  playFrom: (seconds: number) => void;
  seek: (seconds: number) => void;
  nextSpeed: () => void;
};

/** Follows and controls the `<audio>` element that `audioRef` is given to. */
export function usePlayer(duration: number): Player {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    const audio = audioRef.current!;
    const onTime = () => setTime(audio.currentTime);
    const onPlay = () => {
      if (playing !== audio) playing?.pause();
      playing = audio;
      setIsPlaying(true);
      setHasFailed(false);
    };
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      setIsPlaying(false);
      setHasFailed(true);
    };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("error", onError);
    return () => {
      audio.pause();
      if (playing === audio) playing = null;
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
    };
  }, []);

  const play = () => {
    // Rejects if the audio can't load or the listener pauses straight away.
    // The error and pause events already cover both.
    audioRef.current!.play().catch(() => {});
  };
  const seek = (seconds: number) => {
    const target = Math.min(Math.max(seconds, 0), duration);
    audioRef.current!.currentTime = target;
    setTime(target);
  };

  return {
    audioRef,
    isPlaying,
    hasFailed,
    time,
    speed,
    seek,
    toggle: () => (isPlaying ? audioRef.current!.pause() : play()),
    playFrom: (seconds) => {
      seek(seconds);
      play();
    },
    nextSpeed: () => {
      const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
      audioRef.current!.playbackRate = next;
      setSpeed(next);
    },
  };
}
