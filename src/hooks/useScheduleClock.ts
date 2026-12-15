import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

export function useScheduleClock(start: number, reminder = NaN, end = NaN) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const nextUpdate = Math.min(...[start, reminder, end].filter(mark => Number.isFinite(mark) && mark > time));
      if (Number.isFinite(nextUpdate)) {
        timer = setTimeout(update, Math.min(nextUpdate - time, 2_147_483_647));
      }
    };
    update();
    const subscription = AppState.addEventListener('change', update);
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      subscription.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', update);
    };
  }, [start, reminder, end]);
  return now;
}
