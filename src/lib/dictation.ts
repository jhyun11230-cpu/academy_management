"use client";

// 브라우저 음성 받아쓰기 (무료, 크롬·엣지·안드로이드 크롬에서 동작)
// 말하는 동안 글자로 바꿔 줍니다. 오래 조용하면 브라우저가 멈추므로, 사용자가 멈추기 전까지 자동으로 다시 켭니다.

import { useEffect, useRef, useState } from "react";

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  "not-allowed": "마이크 사용이 막혀 있습니다. 주소창 왼쪽 자물쇠 아이콘 → 마이크 → 허용으로 바꿔 주세요.",
  "service-not-allowed": "이 브라우저에서는 음성 인식을 쓸 수 없습니다. 크롬이나 엣지를 이용해 주세요.",
  "audio-capture": "마이크를 찾을 수 없습니다. 마이크가 연결되어 있는지 확인해 주세요.",
  network: "음성 인식 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.",
};

/** onFinal: 문장이 확정될 때마다 그 글자를 넘겨줌 */
export function useDictation(onFinal: (text: string) => void) {
  const [supported] = useState(() => !!getCtor());
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const recRef = useRef<Recognition | null>(null);
  const wantRef = useRef(false); // 사용자가 '멈춤'을 누르기 전까지 계속 듣기
  const onFinalRef = useRef(onFinal);
  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  function start() {
    const Ctor = getCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "ko-KR";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let pending = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) onFinalRef.current(r[0].transcript.trim());
        else pending += r[0].transcript;
      }
      setInterim(pending);
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return; // 조용했을 뿐 → 다시 켬
      wantRef.current = false;
      setError(ERRORS[e.error] ?? `음성 인식 오류: ${e.error}`);
    };
    rec.onend = () => {
      if (wantRef.current) {
        try {
          rec.start();
          return;
        } catch {
          // 다시 켜기 실패 → 멈춤 처리
        }
      }
      wantRef.current = false;
      setListening(false);
      setInterim("");
    };
    recRef.current = rec;
    wantRef.current = true;
    setError("");
    setListening(true);
    rec.start();
  }

  function stop() {
    wantRef.current = false;
    recRef.current?.stop();
  }

  // 창을 닫으면 받아쓰기도 끄기
  useEffect(
    () => () => {
      wantRef.current = false;
      recRef.current?.stop();
    },
    [],
  );

  return { supported, listening, interim, error, start, stop, clearError: () => setError("") };
}
