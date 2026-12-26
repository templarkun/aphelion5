# Paints pictures from prompts/ with ChatGPT through the Codex app: bash paint.sh name1 name2 ... (one picture each, overwrites <name>.png). REF=picture.png sends a picture along, REF=a.png,b.png two.
CX="$(cygpath -u "$(powershell -NoProfile -Command "(Get-AppxPackage OpenAI.Codex).InstallLocation" | tr -d '\r')")/app/resources/codex.exe"
cd "$(dirname "$0")" || exit 1; mkdir -p logs
r(){ "$CX" exec -s workspace-write --skip-git-repo-check -C . ${REF:+-i "$REF"} -o "logs/$1.out" - < "prompts/$1.txt" > "logs/$1.log" 2>&1; echo "done $1 $?"; }
for n in "$@"; do r "$n" & done; wait
