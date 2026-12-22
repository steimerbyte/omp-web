import json, os, uuid, shutil, datetime, random

HOME = "/tmp/omp-audit-home"
AGENT = "/tmp/omp-audit-agent"
PROJECT = "/tmp/omp-audit-project"
for d in (HOME, AGENT, PROJECT):
    os.makedirs(d, exist_ok=True)

# Project files for explorer
os.makedirs(f"{PROJECT}/src/components", exist_ok=True)
os.makedirs(f"{PROJECT}/docs", exist_ok=True)
open(f"{PROJECT}/README.md","w").write("# Demo-Projekt\n\nBeispielprojekt fuer das UI-Audit.\n")
open(f"{PROJECT}/package.json","w").write('{"name":"demo-project","version":"0.1.0"}\n')
open(f"{PROJECT}/src/app.ts","w").write("export function main() {\n  console.log('hello');\n}\n")
open(f"{PROJECT}/src/components/Button.tsx","w").write("export function Button() { return <button>OK</button>; }\n")
open(f"{PROJECT}/docs/notes.md","w").write("# Notes\n\n- Punkt eins\n- Punkt zwei\n")

# demo models.yml + config.yml (no real keys; dummy local provider)
open(f"{AGENT}/models.yml","w").write("""providers:
  demo-gateway:
    baseUrl: http://127.0.0.1:9/v1
    apiKey: demo-not-a-real-key
    auth: apiKey
    api: openai-completions
    models:
      - id: demo-pro
        name: Demo Pro
      - id: demo-fast
        name: Demo Fast
      - id: demo-max
        name: Demo Max
""")
open(f"{AGENT}/config.yml","w").write("""modelRoles:
  default: demo-gateway/demo-pro
  smol: demo-gateway/demo-fast
  slow: demo-gateway/demo-max
  task: demo-gateway/demo-fast
""")

sess_root = f"{AGENT}/sessions/-tmp-omp-audit-project"
os.makedirs(sess_root, exist_ok=True)

def hexid():
    return uuid.uuid4().hex[:8]

def write_session(session_id, ts, title, turns, cwd=PROJECT):
    entries = []
    prev = None
    def add(obj):
        nonlocal prev
        obj_id = hexid()
        entries.append((obj_id, obj, prev))
        prev = obj_id
    # linear chain: first entry parentId null
    # Build lines manually
    lines = []
    lines.append(json.dumps({"type":"title","v":1,"title":title,"source":"auto","updatedAt":ts,"pad":" "*20}, ensure_ascii=False))
    lines.append(json.dumps({"type":"session","version":3,"id":session_id,"timestamp":ts,"cwd":cwd}, ensure_ascii=False))
    chain = None
    def push(record):
        nonlocal chain
        rid = hexid()
        record["id"] = rid
        record["parentId"] = chain
        chain = rid
        lines.append(json.dumps(record, ensure_ascii=False))
    push({"type":"model_change","timestamp":ts,"runtime":{"version":"19.6.1"},"model":"demo-gateway/demo-pro","resolvedModelIsFallback":False})
    push({"type":"thinking_level_change","timestamp":ts,"runtime":{"version":"19.6.1"},"thinkingLevel":"high","configured":None})
    t = datetime.datetime.fromisoformat(ts.replace("Z","+00:00"))
    for turn in turns:
        t = t + datetime.timedelta(seconds=20)
        its = t.isoformat().replace("+00:00","Z")
        uid = hexid()
        push({"type":"message","timestamp":its,"message":{"role":"user","content":[{"type":"text","text":turn["user"]}],"timestamp":int(t.timestamp()*1000)}})
        # assistant message with optional toolCall
        t = t + datetime.timedelta(seconds=8)
        ats = t.isoformat().replace("+00:00","Z")
        content = []
        if turn.get("thinking"):
            content.append({"type":"thinking","thinking":turn["thinking"]})
        if turn.get("tool"):
            tool = turn["tool"]
            content.append({"type":"toolCall","toolCallId":"call_"+hexid(),"toolName":tool["name"],"input":tool["input"]})
        if turn.get("assistant"):
            content.append({"type":"text","text":turn["assistant"]})
        inp = 2000 + len(turn["user"])
        out = 300 + len(turn.get("assistant",""))//4
        push({"type":"message","timestamp":ats,"message":{"role":"assistant","content":content,"model":"demo-pro","provider":"demo-gateway","stopReason":"toolUse" if turn.get("tool") else "stop","usage":{"input":inp,"output":out,"cacheRead":12000,"cacheWrite":0,"cost":{"input":0,"output":0,"cacheRead":0,"cacheWrite":0,"total":0.0012}},"timestamp":int(t.timestamp()*1000)}})
        if turn.get("tool"):
            tool = turn["tool"]
            t = t + datetime.timedelta(seconds=2)
            tts = t.isoformat().replace("+00:00","Z")
            push({"type":"message","timestamp":tts,"message":{"role":"toolResult","toolCallId":content[-2]["toolCallId"] if turn.get("assistant") else content[-1]["toolCallId"],"toolName":tool["name"],"isError":False,"content":[{"type":"text","text":tool["output"]}]}})
            if turn.get("after_tool"):
                t = t + datetime.timedelta(seconds=6)
                ats2 = t.isoformat().replace("+00:00","Z")
                push({"type":"message","timestamp":ats2,"message":{"role":"assistant","content":[{"type":"text","text":turn["after_tool"]}],"model":"demo-pro","provider":"demo-gateway","stopReason":"stop","usage":{"input":inp+900,"output":420,"cacheRead":18000,"cacheWrite":0,"cost":{"input":0,"output":0,"cacheRead":0,"cacheWrite":0,"total":0.0018}},"timestamp":int(t.timestamp()*1000)}})
    fn = f"{ts.replace(':','-').replace('.','-')}_{session_id}.jsonl"
    with open(f"{sess_root}/{fn}","w") as f:
        f.write("\n".join(lines)+"\n")
    return fn

# Session A
write_session("11111111-aaaa-4bbb-8ccc-000000000001","2026-12-20T09:15:00.000Z","Werkhalle: Navigation und Dichte prüfen", [
 {"user":"Bitte prüfe die Navigation der Werkhalle. Wo verstecken sich Aktionen, die man täglich braucht?",
  "thinking":"Der Nutzer fragt nach der täglichen Navigation. Ich schaue mir AppRail und SessionSidebar an und liste die Aktionen mit ihren Trefferflächen auf.",
  "tool":{"name":"read","input":{"path":"src/components/Button.tsx"},"output":"1|export function Button() {\n2|  return <button>OK</button>;\n3|}\n"},
  "after_tool":"Die täglichen Aktionen liegen in **drei** Ebenen verteilt:\n\n1. **AppRail** (72 px): Neue Sitzung, Projekte, Kalender, Geplante Aufgaben, Skills, Newsletter, Einstellungen.\n2. **SessionSidebar** (320 px): Projekte, Sitzungen, Suche, Datei-Explorer.\n3. **Topbar** (48 px): Modell, Tool-Preset, Kontext-Meter, Vibe, Session-Menü.\n\n### Erste Beobachtung\n\n| Aktion | Ort | Trefferfläche |\n|---|---|---|\n| Neue Sitzung | AppRail oben | 64×56 px |\n| Einstellungen | AppRail unten | 64×56 px |\n| Sidebar ein/aus | AppRail unten | 64×56 px |\n| Modell wechseln | Topbar | 28 px hoch |\n\n```tsx\nconst NAV = [\"Work\", \"System\"] as const;\nexport function Rail() {\n  return <nav aria-label=\"Hauptnavigation\">{NAV.join(\" / \")}</nav>;\n}\n```\n\nDie Rail trägt viel Verantwortung, konkurriert aber mit der Sidebar um denselben linken Rand."},
 {"user":"Vergleiche das mit dem Kalender: wie viele Klicks braucht ein neuer Termin?",
  "tool":{"name":"bash","input":{"command":"rg -n 'newEvent|onCreate' src"},"output":"src/components/Button.tsx:2:  return <button>OK</button>;\n"},
  "after_tool":"Ein neuer Termin braucht **zwei** Klicks: erst die Tageszelle öffnen, dann im Sheet „Neuer Termin“. Auf dem Desktop fehlt ein sichtbarer Primär-Button im Kopf; die einzige Beschriftung ist das Plus-Symbol rechts oben im Raster."},
 {"user":"Was passiert auf 390 px Breite mit der Topbar?",
  "after_tool":"Auf 390 px rutscht die Topbar in eine horizontal scrollbare Zeile. Modellwahl, Tool-Preset und Kontext-Meter sind dann nur noch durch Wischen erreichbar; der Grid-Trigger und der Sidebar-Trigger bleiben bei 44×44 px. Der Chat verliert rund 120 px Höhe an Kopf- und Fußzeile."},
 {"user":"Danke. Fasse die drei wichtigsten Befunde in einem Satz je Punkt zusammen.",
  "after_tool":"1. **Drei Navigationsebenen** konkurrieren um 392 px am linken Rand (72 + 320).\n2. **Kritische Statusanzeigen** (Modell, Kontext, Vibe) sitzen in einer 28-px-Zeile.\n3. **Mobile Topbar** versteckt diese Anzeigen hinter horizontalem Scrollen."},
])

# Session B
write_session("22222222-bbbb-4ccc-8ddd-000000000002","2026-12-19T14:30:00.000Z","Kalender Dezember planen", [
 {"user":"Lege drei Termine für den 22. bis 24. Dezember an.",
  "tool":{"name":"calendar_create","input":{"title":"Design-Review"},"output":"ok"},
  "after_tool":"Drei Termine sind eingetragen:\n- **Design-Review** am 22.12. um 10:00\n- **Winter-Sprint Planung** am 23.12. ganztägig\n- **Jahresabschluss** am 24.12. um 14:00"},
 {"user":"Welche Termine kollidieren?",
  "after_tool":"Nur am 23.12. überschneidet sich *Winter-Sprint Planung* mit dem Serien-Termin **Wochen-Sync** (09:00–09:30)."},
])

# Session C: overfull long chat
turns = []
for i in range(1, 9):
    turns.append({
      "user": f"Runde {i}: Analysiere die Ausgabe des Builds und finde die Ursache für den überlangen Zeilenumbruch in der Tabelle. " + ("Bitte vollständig begründen. " * 4),
      "thinking": "Ich vergleiche die gemessenen Breiten mit den CSS-Regeln und prüfe, ob eine unbrechbare Zeichenkette den Container aufspannt.",
      "assistant": ("Die Tabelle ist **breiter** als ihr Container, weil die Zelle mit dem Pfad keine `min-width: 0` besitzt und ein langer Token `https://omp.steimercloud.xyz/api/sessions/11111111-aaaa-4bbb-8ccc-000000000001/export?format=markdown&includeTools=true&includeThinking=true` nicht umbrechen darf.\n\n" if i == 5 else f"Runde {i}: Die Messung ergab eine horizontale Überlauflänge von **{i*13} px** bei 390 px Viewport. Der Code-Block ist nicht scrollbar, sondern schiebt die gesamte Seite.\n\n")
      + ("```ts\n" + "\n".join([f"const line{j} = computeLayoutWidth(container, viewport, {i}, 'measure-token-{j}'); // erwartet 320px" for j in range(1, 12)]) + "\n```\n\n" if i % 2 else "")
      + "| Spalte | Wert |\n|---|---|\n| Container | 342 px |\n| Inhalt | " + str(360 + i*13) + " px |\n| Überlauf | " + str(i*13) + " px |\n",
    })
write_session("33333333-cccc-4ddd-8eee-000000000003","2026-12-18T18:00:00.000Z","Langer Verlauf: Überlauf und Dichte", turns)

# Calendar demo data (Dec 2026)
now = "2026-12-20T10:00:00.000Z"
events = [
 {"id":"ev-1","title":"Design-Review Werkhalle","description":"Navigation, Dichte und Kontraste durchgehen.","location":"Raum 3","start":"2026-12-21T10:00","end":"2026-12-21T11:30","allDay":False,"color":"accent","createdAt":now,"updatedAt":now},
 {"id":"ev-2","title":"Winter-Sprint Planung","start":"2026-12-22","end":"2026-12-22","allDay":True,"color":"success","createdAt":now,"updatedAt":now},
 {"id":"ev-3","title":"Wochen-Sync","description":"Kurzer Statusabgleich","start":"2026-12-23T09:00","end":"2026-12-23T09:30","allDay":False,"color":"warning","createdAt":now,"updatedAt":now},
 {"id":"ev-4","title":"Jahresabschluss","location":"Online","start":"2026-12-24T14:00","end":"2026-12-24T16:00","allDay":False,"color":"violet","createdAt":now,"updatedAt":now},
 {"id":"ev-5","title":"Audit-Abgabe","start":"2026-12-21","end":"2026-12-21","allDay":True,"color":"danger","createdAt":now,"updatedAt":now},
 {"id":"ev-6","title":"1:1 mit Ops","start":"2026-12-22T15:00","end":"2026-12-22T15:45","allDay":False,"color":"accent","createdAt":now,"updatedAt":now},
 {"id":"ev-7","title":"Silvester-Vorbereitung","start":"2026-12-31T17:00","end":"2026-12-31T18:00","allDay":False,"color":"warning","createdAt":now,"updatedAt":now},
 {"id":"ev-8","title":"Adventskalender Türchen 21","start":"2026-12-21T08:00","end":"2026-12-21T08:15","allDay":False,"color":"success","createdAt":now,"updatedAt":now},
 {"id":"ev-9","title":"Team-Frühstück","start":"2026-12-18T09:00","end":"2026-12-18T10:00","allDay":False,"color":"accent","createdAt":now,"updatedAt":now},
 {"id":"ev-10","title":"Release omp-web 0.31","start":"2026-12-17","end":"2026-12-17","allDay":True,"color":"accent","createdAt":now,"updatedAt":now},
]
open(f"{AGENT}/omp-web-calendar.json","w").write(json.dumps({"events":events}, ensure_ascii=False, indent=2)+"\n")

# Quick phrases
phrases = [
 {"label":"Zusammenfassen","text":"Fasse den bisherigen Verlauf in fünf Stichpunkten zusammen."},
 {"label":"Tests prüfen","text":"Prüfe die letzten Änderungen gegen die bestehenden Tests und melde nur echte Regressionen."},
 {"label":"Review","text":"Reviewe den aktuellen Diff aus Nutzerperspektive: Korrektheit, Lesbarkeit, Risiken."},
 {"label":"Nächster Schritt","text":"Schlage den nächsten konkreten Schritt vor und begründe ihn kurz."},
]
open(f"{AGENT}/omp-web-quick-phrases.json","w").write(json.dumps({"phrases":phrases}, ensure_ascii=False, indent=2)+"\n")

# Scheduled tasks
tasks = [
 {"id":"task-1","name":"Täglicher Build-Check","cron":"0 7 * * 1-5","prompt":"Prüfe den Produktionsbuild und melde Fehler.","provider":"demo-gateway","modelId":"demo-fast","thinkingLevel":"medium","enabled":True,"createdAt":"2026-12-01T08:00:00.000Z","updatedAt":"2026-12-20T08:00:00.000Z","lastRunAt":"2026-12-21T07:00:00.000Z","lastRunStatus":"ok"},
 {"id":"task-2","name":"Wochen-Newsletter KI","cron":"0 8 * * 1","prompt":"Recherchiere die wichtigsten KI-Meldungen der Woche und schreibe einen Newsletter.","provider":"demo-gateway","modelId":"demo-max","thinkingLevel":"high","enabled":True,"createdAt":"2026-12-02T09:30:00.000Z","updatedAt":"2026-12-19T09:30:00.000Z","lastRunAt":"2026-12-15T08:00:00.000Z","lastRunStatus":"error"},
 {"id":"task-3","name":"Monatliches Backup-Protokoll","cron":"0 6 1 * *","prompt":"Erstelle ein Protokoll über die Backup-Läufe des Monats.","provider":"demo-gateway","modelId":"demo-pro","enabled":False,"createdAt":"2026-12-05T11:00:00.000Z","updatedAt":"2026-12-05T11:00:00.000Z"},
]
open(f"{AGENT}/omp-web-scheduled-tasks.json","w").write(json.dumps({"schemaVersion":1,"tasks":tasks}, ensure_ascii=False, indent=2)+"\n")

# Bots
bots = [
 {"id":"bot-1","name":"Recherche-Bot","slug":"recherche-bot","purpose":"Sammelt Quellen und fasst sie zusammen.","workspace":None,"model":"demo-gateway/demo-fast","createdAt":"2026-12-03T10:00:00.000Z","updatedAt":"2026-12-03T10:00:00.000Z"},
 {"id":"bot-2","name":"Release-Wächter","slug":"release-waechter","purpose":"Beobachtet Builds und Releases.","workspace":PROJECT,"model":"demo-gateway/demo-pro","createdAt":"2026-12-06T12:00:00.000Z","updatedAt":"2026-12-06T12:00:00.000Z"},
]
open(f"{AGENT}/omp-web-bots.json","w").write(json.dumps({"schemaVersion":1,"bots":bots}, ensure_ascii=False, indent=2)+"\n")

print("setup done:", os.listdir(AGENT), os.listdir(sess_root))
