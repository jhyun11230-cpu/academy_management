"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Badge, Button, Card, CardTitle, Field, PageHeader, inputCls } from "@/components/ui";
import { useStore, useStoreStatus } from "@/lib/store";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/types";
import { formatMonthKo, formatPhone, thisMonth } from "@/lib/utils";

/** 청구서 안내 문구 미리보기: {학원명} {학생} {월} {금액} 자리를 채움 */
function previewMessage(s: Settings) {
  return s.billMessage
    .replaceAll("{학원명}", s.academyName || "○○학원")
    .replaceAll("{학생}", "홍길동")
    .replaceAll("{월}", formatMonthKo(thisMonth()))
    .replaceAll("{금액}", "250,000원");
}

function Section({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardTitle action={badge}>{title}</CardTitle>
      <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

export function AdminView() {
  const { data, saveSettings } = useStore();
  const status = useStoreStatus();
  const [f, setF] = useState<Settings>(data.settings);
  const [channelsText, setChannelsText] = useState(data.settings.consultChannels.join(", "));
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setF((p) => ({ ...p, [key]: value }));

  const channels = channelsText.split(",").map((x) => x.trim()).filter(Boolean);
  const next: Settings = { ...f, consultChannels: channels };
  const dirty = JSON.stringify(next) !== JSON.stringify(data.settings);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (next.payssamEnabled && (!next.payssamMember.trim() || !next.payssamMerchant.trim())) {
      alert("결제선생을 사용하려면 파트너 사용자 코드와 매장 코드를 입력해 주세요.");
      return;
    }
    saveSettings({ ...next, payssamMember: next.payssamMember.trim(), payssamMerchant: next.payssamMerchant.trim() });
    alert("저장했습니다.");
  }

  function restoreDefaultMessage() {
    set("billMessage", DEFAULT_SETTINGS.billMessage);
  }

  return (
    <form onSubmit={submit}>
      <PageHeader
        title="관리자"
        description="결제에 필요한 정보와 운영하면서 바뀔 수 있는 설정을 관리합니다."
        actions={
          <Button type="submit" disabled={!dirty}>
            {dirty ? "변경 내용 저장" : "저장됨"}
          </Button>
        }
      />

      <div className="space-y-6">
        <Section title="🏫 학원 기본 정보">
          <Field label="학원 이름">
            <input className={inputCls} value={f.academyName} onChange={(e) => set("academyName", e.target.value)} placeholder="예: 새솔수학학원" />
          </Field>
          <Field label="대표 전화">
            <input
              className={inputCls}
              value={f.academyPhone}
              onChange={(e) => set("academyPhone", formatPhone(e.target.value))}
              placeholder="010-0000-0000 또는 02-000-0000"
              inputMode="tel"
            />
          </Field>
        </Section>

        <Section title="📣 수납 알림">
          <Field label="알림 기준 (수납일 며칠 전부터)">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">D-</span>
              <input
                type="number"
                min={0}
                max={31}
                className={`${inputCls} max-w-24 text-center`}
                value={f.notifyDaysBefore}
                onChange={(e) => set("notifyDaysBefore", Math.min(31, Math.max(0, Math.round(Number(e.target.value) || 0))))}
              />
              <span className="text-sm text-slate-600">일</span>
            </div>
          </Field>
          <p className="self-end text-xs text-slate-500">
            수납 관리(학생별)에서 수납일까지 {f.notifyDaysBefore}일 이하 남은 미납 원생이 알림 대상으로 표시됩니다.
          </p>
        </Section>

        <Section
          title="💳 결제선생 연동"
          badge={f.payssamEnabled ? <Badge tone="green">사용</Badge> : <Badge>사용 안 함</Badge>}
        >
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="h-4 w-4 accent-indigo-600"
              checked={f.payssamEnabled}
              onChange={(e) => set("payssamEnabled", e.target.checked)}
            />
            결제선생으로 수강료 청구서(카카오 알림톡 + 결제 링크) 보내기
          </label>
          <Field label="파트너 사용자 코드 (member)">
            <input className={inputCls} value={f.payssamMember} onChange={(e) => set("payssamMember", e.target.value)} placeholder="결제선생에서 받은 코드" />
          </Field>
          <Field label="파트너 매장 코드 (merchant)">
            <input className={inputCls} value={f.payssamMerchant} onChange={(e) => set("payssamMerchant", e.target.value)} placeholder="결제선생에서 받은 코드" />
          </Field>
          <Field label="청구서 유효기간">
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-600">발송일로부터</span>
              <input
                type="number"
                min={1}
                max={90}
                className={`${inputCls} max-w-24 text-center`}
                value={f.billExpireDays}
                onChange={(e) => set("billExpireDays", Math.min(90, Math.max(1, Math.round(Number(e.target.value) || 1))))}
              />
              <span className="text-sm text-slate-600">일</span>
            </div>
          </Field>
          <div />
          <Field label="청구서 안내 문구" className="sm:col-span-2">
            <textarea className={`${inputCls} min-h-20`} value={f.billMessage} onChange={(e) => set("billMessage", e.target.value)} />
            <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              바꿔 넣는 자리: {"{학원명} {학생} {월} {금액}"}
              <button type="button" className="underline" onClick={restoreDefaultMessage}>기본 문구로</button>
            </span>
          </Field>
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 sm:col-span-2">
            <p className="mb-1 text-xs font-medium text-slate-500">미리보기</p>
            {previewMessage(f)}
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800 sm:col-span-2">
            🔒 <b>결제선생 API Key(비밀 열쇠)는 이 화면에 입력하지 않습니다.</b> 이 화면의 값은 프로그램 주소를 아는 사람이 볼 수 있기 때문입니다.
            API Key는 실제 발송 기능을 연결할 때 Vercel의 서버 전용 환경변수로 등록합니다.
          </div>
        </Section>

        <Section title="🛠 운영 설정">
          <Field label="상담 경로 선택지 (쉼표로 구분)" className="sm:col-span-2">
            <input className={inputCls} value={channelsText} onChange={(e) => setChannelsText(e.target.value)} />
            <span className="mt-1 block text-xs text-slate-500">상담 관리의 &lsquo;상담 경로&rsquo; 목록에 나옵니다. 현재 {channels.length}개</span>
          </Field>
          <p className="text-xs text-slate-400 sm:col-span-2">
            운영하면서 바뀌는 값(과목 목록, 할인 규칙 등)은 이 영역에 계속 추가할 예정입니다.
          </p>
        </Section>

        <Section title="🗄 데이터 저장">
          <p className="text-sm text-slate-600 sm:col-span-2">
            저장 방식: {status.mode === "supabase" ? <Badge tone="green">Supabase DB</Badge> : <Badge tone="amber">이 브라우저에만 저장</Badge>}
          </p>
        </Section>
      </div>

      {dirty && (
        <div className="sticky bottom-4 mt-6 flex justify-end">
          <Button type="submit" className="shadow-lg">변경 내용 저장</Button>
        </div>
      )}
    </form>
  );
}
