// 키보드가 올라왔을 때 지금 입력하는 칸이 키보드나 아래에 붙은 버튼에 가려지면, 그 칸이 보이게 화면을 올린다.
// Screen은 키보드만큼 본문을 줄여 주지만(KeyboardAvoidingView) 스크롤 위치는 그대로라서, 화면 아래쪽의 칸은 가려진 채로 남는다.
//
//   const kb = useKeyboardReveal(120);                       // 120: 아래에 붙은 버튼이 차지하는 높이(없으면 24)
//   <Screen scrollProps={kb.scrollProps} footer={…}>
//     <TextField onFocus={kb.onFocus} … />
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Keyboard, TextInput, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';

/** 떠 있는 상단 바 아래로 칸이 숨지 않게 남겨 두는 위쪽 높이 */
const TOP_SPACE = 130;

export function useKeyboardReveal(bottomSpace = 24) {
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);

  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const keyboardY = Keyboard.metrics()?.screenY;
    if (!input || keyboardY == null || !ref.current) return;
    input.measureInWindow((_x, y, _w, h) => {
      const limit = keyboardY - bottomSpace;
      const over = y + h - limit;
      // 칸이 남은 높이보다 크면 칸의 윗부분이 보이게 맞춘다
      const delta = over > 0 ? Math.min(over, y - TOP_SPACE) : y < TOP_SPACE ? y - TOP_SPACE : 0;
      if (Math.abs(delta) > 1) ref.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: true });
    });
  }, [bottomSpace]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', reveal);
    return () => sub.remove();
  }, [reveal]);

  /** 키보드가 이미 올라와 있을 때 다른 칸으로 옮기면 그 칸을 보이게 한다(처음 올라올 때는 keyboardDidShow가 맡는다) */
  const onFocus = useCallback(() => {
    if (Keyboard.isVisible()) setTimeout(reveal, 60);
  }, [reveal]);

  const scrollProps = useMemo(
    () => ({
      ref,
      scrollEventThrottle: 32,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        offset.current = e.nativeEvent.contentOffset.y;
      },
    }),
    [],
  );

  return { scrollProps, onFocus };
}
