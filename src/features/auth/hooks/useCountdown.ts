import { useCallback, useEffect, useState } from 'react';

export function useCountdown(initialSeconds: number) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const reset = useCallback((nextSeconds = initialSeconds) => {
    setSecondsLeft(nextSeconds);
  }, [initialSeconds]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return {
    secondsLeft,
    isReady: secondsLeft <= 0,
    formatted: `${mins}:${secs}`,
    reset,
  };
}
