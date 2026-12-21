# 고유 캐릭터 남은 묶음을 사람 없이 차례로 만듦 (계획 15, 12-21 사용자 "일단 생성만, 네트워크 곧 끊김").
# 묶음마다: 명단 → roster.json → 참고 그림 → 후보 4장 → 고른 번호(비어 있으면 1) → 카드 마무리 → 로컬 커밋. push 는 안 함.
# 실행: powershell -File src/tools/run_batches.ps1 -WaitPid {돌고 있는 gen_cards pid} -From 2 -To 6
param([int]$WaitPid = 0, [int]$From = 2, [int]$To = 6)
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
$py = 'C:\Users\USER\anaconda3\envs\pixelgen\python.exe'
$env:HF_HOME = 'models/hf'; $env:HF_HUB_OFFLINE = '1'; $env:PYTHONUTF8 = '1'
$log = 'logs/run_batches.log'
function Say($m) { "$(Get-Date -Format 'HH:mm:ss') $m" | Out-File -FilePath $log -Append -Encoding utf8 }
function Py($script, $tag) {
  $p = Start-Process -FilePath $py -ArgumentList $script -NoNewWindow -PassThru -RedirectStandardOutput "logs/$tag.log" -RedirectStandardError "logs/$tag.err"
  try { $p.PriorityClass = 'BelowNormal' } catch {}
  $p.WaitForExit()
  Say "$script exit $($p.ExitCode)"
}

if ($WaitPid) { Say "wait pid $WaitPid"; try { Wait-Process -Id $WaitPid -ErrorAction Stop } catch {} }
for ($b = $From; $b -le $To; $b++) {
  $n = 44 * $b
  Say "batch $b ($n)"
  if ($b -gt $From -or -not $WaitPid) {
    & 'C:\Users\USER\anaconda3\python.exe' src/tools/gen_roster.py $n | Out-File -FilePath $log -Append -Encoding utf8
    $env:ROSTER = '1'; & npx vitest run src/tools/roster.test.ts *> "logs/roster-b$b.log"; Remove-Item Env:ROSTER
    Py 'src/tools/card_refs.py' "card_refs-b$b"
    Py 'src/tools/gen_cards.py' "gen_cards-b$b"
  }
  & 'C:\Users\USER\anaconda3\python.exe' -c "import json;p='src/assets/cards/picks.json';d=json.load(open(p,encoding='utf-8'));o=[r['id'] for r in json.load(open('data/cards/roster.json',encoding='utf-8'))];out={k:d.get(k,1) for k in o};open(p,'w',encoding='utf-8',newline='\n').write(json.dumps(out,ensure_ascii=False,indent=0)+'\n');print('picks',len(out))" | Out-File -FilePath $log -Append -Encoding utf8
  Py 'src/tools/finish_cards.py' "finish_cards-b$b"
  git add -A src | Out-Null
  $msg = "고유 캐릭터 묶음 $b ($n 명까지) 카드 그림 (후보 1 자동, 사람 확인 전)`n`nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`nClaude-Session: https://claude.ai/code/session_01NTpbXVgBsM8yQ3WbFSVFfz`n"
  [IO.File]::WriteAllText((Join-Path (Get-Location) 'logs/commit_msg.txt'), $msg, (New-Object Text.UTF8Encoding $false))
  git commit -q -F logs/commit_msg.txt 2>&1 | Out-File -FilePath $log -Append -Encoding utf8
  Say "batch $b done"
}
Say 'all done'
