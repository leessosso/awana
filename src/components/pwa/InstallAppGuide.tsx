import { useState, type ReactNode } from 'react'
import { Download, Share, MoreVertical, ExternalLink } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { Button } from '../ui/Button'
import { useInstallGuide, useInstallPrompt } from '../../hooks/useInstallPrompt'
import type { InstallGuide } from '../../lib/pwaInstall'

function Step({ index, children }: { index: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
        {index}
      </span>
      <span className="pt-0.5 text-sm leading-relaxed text-foreground">{children}</span>
    </li>
  )
}

function GuideBody({
  guide,
  onPrompt,
  prompting,
  promptResult,
}: {
  guide: InstallGuide
  onPrompt: () => void
  prompting: boolean
  promptResult: 'accepted' | 'dismissed' | 'unavailable' | null
}) {
  switch (guide) {
    case 'android-prompt':
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            아래 버튼을 누르면 홈 화면에 AWANA 731 아이콘이 생깁니다. 다음부터는 그 아이콘으로 바로 열 수 있습니다.
          </p>
          <Button type="button" className="w-full" onClick={onPrompt} disabled={prompting}>
            <Download className="mr-2 h-4 w-4" />
            {prompting ? '추가하는 중...' : '바로 홈 화면에 추가'}
          </Button>
          {promptResult === 'dismissed' ? (
            <p className="text-xs text-muted-foreground">
              추가하지 않았습니다. 오른쪽 위 <MoreVertical className="inline h-3.5 w-3.5" aria-label="메뉴" /> 메뉴에서{' '}
              <span className="font-medium">홈 화면에 추가</span> 또는 <span className="font-medium">앱 설치</span>를 눌러도 됩니다.
            </p>
          ) : null}
        </div>
      )
    case 'android-manual':
      return (
        <ol className="space-y-3">
          <Step index={1}>
            브라우저 오른쪽 위 <MoreVertical className="inline h-4 w-4" aria-label="메뉴" /> 메뉴를 누릅니다. 삼성
            인터넷은 오른쪽 아래 메뉴입니다.
          </Step>
          <Step index={2}>
            <span className="font-medium">홈 화면에 추가</span> 또는 <span className="font-medium">앱 설치</span>를
            누릅니다.
          </Step>
          <Step index={3}>
            <span className="font-medium">추가</span> 또는 <span className="font-medium">설치</span>를 누르면 홈 화면에
            AWANA 731 아이콘이 생깁니다.
          </Step>
        </ol>
      )
    case 'android-in-app':
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            카카오톡·네이버 같은 앱 안에서 열린 화면에서는 홈 화면에 추가할 수 없습니다. 먼저 다른 브라우저로 열어 주세요.
          </p>
          <ol className="space-y-3">
            <Step index={1}>
              오른쪽 아래(또는 오른쪽 위) <MoreVertical className="inline h-4 w-4" aria-label="메뉴" /> 메뉴를 누릅니다.
            </Step>
            <Step index={2}>
              <span className="font-medium">다른 브라우저로 열기</span>를 눌러 Chrome으로 엽니다.
            </Step>
            <Step index={3}>
              Chrome에서 오른쪽 위 <MoreVertical className="inline h-4 w-4" aria-label="메뉴" /> →{' '}
              <span className="font-medium">홈 화면에 추가</span> 또는 <span className="font-medium">앱 설치</span>를
              누릅니다.
            </Step>
          </ol>
        </div>
      )
    case 'ios-safari':
      return (
        <ol className="space-y-3">
          <Step index={1}>
            화면 아래(아이패드는 위) 가운데 <Share className="inline h-4 w-4" aria-label="공유" /> 공유 버튼을 누릅니다.
          </Step>
          <Step index={2}>
            목록을 내려 <span className="font-medium">홈 화면에 추가</span>를 누릅니다.
          </Step>
          <Step index={3}>
            오른쪽 위 <span className="font-medium">추가</span>를 누르면 홈 화면에 AWANA 731 아이콘이 생깁니다.
          </Step>
        </ol>
      )
    case 'ios-in-app':
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            카카오톡 같은 앱 안에서 열린 화면에서는 홈 화면에 추가할 수 없습니다. 먼저 Safari로 열어 주세요.
          </p>
          <ol className="space-y-3">
            <Step index={1}>
              오른쪽 아래 <MoreVertical className="inline h-4 w-4" aria-label="메뉴" /> 또는{' '}
              <ExternalLink className="inline h-4 w-4" aria-label="다른 브라우저로 열기" /> 버튼을 누릅니다.
            </Step>
            <Step index={2}>
              <span className="font-medium">Safari로 열기</span>(또는 <span className="font-medium">다른 브라우저로 열기</span>)를
              누릅니다.
            </Step>
            <Step index={3}>
              Safari에서 아래 가운데 <Share className="inline h-4 w-4" aria-label="공유" /> 공유 →{' '}
              <span className="font-medium">홈 화면에 추가</span> → 오른쪽 위 <span className="font-medium">추가</span>를
              누릅니다.
            </Step>
          </ol>
        </div>
      )
    case 'desktop':
      return (
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>홈 화면 추가는 휴대폰에서 쓰는 기능입니다. 휴대폰으로 이 주소를 열고 아래 방법대로 추가하세요.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              안드로이드 Chrome: 오른쪽 위 <MoreVertical className="inline h-3.5 w-3.5" aria-label="메뉴" /> →{' '}
              <span className="font-medium text-foreground">홈 화면에 추가</span> 또는{' '}
              <span className="font-medium text-foreground">앱 설치</span>
            </li>
            <li>
              아이폰 Safari: <Share className="inline h-3.5 w-3.5" aria-label="공유" /> 공유 →{' '}
              <span className="font-medium text-foreground">홈 화면에 추가</span> →{' '}
              <span className="font-medium text-foreground">추가</span>
            </li>
          </ul>
        </div>
      )
    case 'installed':
      return <p className="text-sm text-muted-foreground">이미 홈 화면 앱으로 열려 있습니다.</p>
  }
}

export function InstallAppDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const guide = useInstallGuide()
  const { promptInstall } = useInstallPrompt()
  const [prompting, setPrompting] = useState(false)
  const [promptResult, setPromptResult] = useState<'accepted' | 'dismissed' | 'unavailable' | null>(null)

  const handlePrompt = async () => {
    setPrompting(true)
    const result = await promptInstall()
    setPrompting(false)
    setPromptResult(result)
    if (result === 'accepted') onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>홈 화면에 추가</DialogTitle>
          <DialogDescription>앱처럼 아이콘을 눌러 바로 열 수 있습니다.</DialogDescription>
        </DialogHeader>
        <GuideBody guide={guide} onPrompt={handlePrompt} prompting={prompting} promptResult={promptResult} />
      </DialogContent>
    </Dialog>
  )
}

/** 로그인 화면 아래에 두는 작은 안내 버튼. 이미 홈 화면 앱으로 열었으면 보이지 않는다. */
export function InstallAppLoginHint() {
  const guide = useInstallGuide()
  const [open, setOpen] = useState(false)
  if (guide === 'installed') return null
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Download className="h-4 w-4" />
        앱처럼 홈 화면에 추가하는 방법
      </button>
      <InstallAppDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
