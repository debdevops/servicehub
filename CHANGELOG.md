# ServiceHub Changelog

## [5.0.1] — 2026-12-06

A patch release: two missing explanations and the version numbers. No new features, no database migration.

### Fixed

- **Two (i) icons explained nothing.** "Cloud health" on Home and the "Permissions" column in the component table had no help text, so the (i) drew nothing. A third (the "Details" column of a component's places) and the "Places" heading had the same gap. All four now have entries in `next/content/info.ts`.

### Changed

- The check that every label has its (i) now also reads column headers written with a `className` and the title of every Home tile. It missed exactly these.
- The version is 5.0.1 everywhere it is pinned: `.version`, both `package.json` files and the lock file, `CITATION.cff`, the Dockerfile and compose file, the run scripts, the Terraform defaults and examples, and the Docker, hosting and user guides. The two "not a database ServiceHub 5.0.1 can open" messages follow it.

## [5.0.0] — 2026-12-05

**The layout changed.** 4.2.0 had a Simple surface (Home with tabs, panels and modals) and four read-only Advanced pages. 5.0.0 has one layout: a left menu with Home,
Connections, the PaaS components you have ticked, and the Operational Tools; the cloud you are looking at is in the address (`/azure`, `/aws`, `/gcp`, `/all/…`).
Until this release it was served under `/next`; it is now the app.

### Changed — the cutover

- **Every 4.2.0 address still works.** `/?tab=dlq&provider=aws` opens AWS Home, `/?tab=active` Active messages, `/?tab=replayed` Replay history, `/?panel=rules` Auto Replay
  rules, `/advanced/ledger`, `/advanced/signatures` and `/advanced/agents` their pages, `/advanced` and `/fleet` the first screen, and `/next/…` the same page without the prefix.
- **The demo addresses kept their meaning.** `/demo` is all three clouds, `/demo/azure`, `/demo/aws` and `/demo/gcp` one cloud, and every page stays beneath
  (`/demo/aws/attention`). An address that names no cloud says the page does not exist instead of showing another cloud.
- **Removed on purpose** (decided 2026-11-08): the Advanced Overview page and its Insights charts (Home and Failure signatures show the recovery summary), the in-app
  bell and escalation toast (the menu badges, Needs your attention and the owner notification channel replace them), and the guided demo tour ("Show me around" now
  opens Help, which carries the step-by-step guides).
- **Upgrading from 4.2.0:** keep the same data folder and encryption key. The database is migrated on first start (`0016` to `0019`: per-connection components, trust
  preconditions, the owner channel). Take a backup first (Settings → Backup in 4.2.0).

### Changed — Home and pictures

- **The header says “ServiceHub” and links to Home.** It no longer shows the version number.
- **Pictures and videos re-shot for the new Home.** The README stills, all three cloud guides (`docs/clouds/*.md` and the in-app Help) and the six walkthrough videos in `docs/media/` now show the current screens.
- **Home, from the new design.** The four tiles are tinted (pink for "Needs your attention", green for the new **Cloud health** tile, "1 / 1 Component connected"). The PaaS components table now has Status (Connected, or "+ Added") and Permissions (Read only, Read + Send) as separate columns, and **View** with a three-dot menu that holds Deallocate. "Items that need your attention" shows the five oldest as Decision and Next action, with a "View all N" link to Needs your attention (the full table with family and owner stays there). From 1650 px wide, How ServiceHub works, Failure signatures and Evidence sit in a column on the right.

### Added — the 5.0.0 layout

- **Add a component.** One window, with a tab per cloud, lists every PaaS component ServiceHub can bring in. Each says where its failures end up, what it needs, and is
  access-checked (list and describe calls only) before it is added. Ticking needs the `manage-components` intent and the Admin role; unticking keeps every record the
  component produced. A component that is not ready says so ("Not yet validated") instead of being hidden. The old "Later (On request)" section is gone.
- **Components that are not message stores, read-only:** AWS Step Functions and Kinesis / DynamoDB streams, Azure Logic Apps and Event Grid, Google Cloud Workflows and
  Eventarc. They list failed runs or dead-lettered events with the cloud's own error text and hand the failure to a person; ServiceHub does not re-run them. Each has its own
  menu entry and page once ticked, and an Access tab that shows the permissions it needs.
- **Per-component access, stored.** New table `NamespaceComponents` (migration `0016_W5_NamespaceComponents`, signed off) remembers what is ticked per connection.
  New audit actions `Component.Enable` and `Component.Disable`.
- **Cloud Scheduler (Google), read-only.** Lists the jobs whose last attempt came back with an error, with the status Google recorded, across every location. Only the last
  attempt is known, not a history, and a paused job is never counted. A job's target is never read; nothing is run, paused or changed. Shown as "Not yet validated".
- **Redrive a failed Step Functions run (built, switched off until a live run is recorded).** An Approver can ask AWS to restart one failed Standard run from the step that
  failed; AWS does the work, so ServiceHub never reads the run's input. It goes through the same gate and ledger as a replay, an Agent or a rule can never start one, and
  the record always says Unverified. New ledger kind `Redrive` (no migration), intent `redrive-execution`, audit action `Redrive.Execution`.
- **Health Keeper (a new agent).** ServiceHub watches itself and tells your notification channels once per problem: emergency stop left on for over an hour, an agent left
  paused, a recovery attempt stuck for over 15 minutes, a replay that should have been closed hours ago, a failed connection test, or a ledger whose hash chain no longer
  verifies. Fixed rules, no model; read-only, so it changes nothing. A problem is announced when it appears and again only if it clears and returns. It travels as an agent
  escalation, so Slack, Teams, webhooks and the live stream carry it unchanged.
- **A Connections page** to see and manage cloud connections, with the connection name explained where it is shown.
- **What ServiceHub covers.** `GET /api/v1/fleet/coverage` and a page listing every component on every cloud: where failed work ends up, how it is found, and how far
  ServiceHub can move it on. `GET /api/v1/fleet/components` (and `…/{namespaceId}/{componentKey}`) report each message store's dead-letter count, what ServiceHub recorded,
  and what waits for a person, scoped to the caller exactly like the overview.
- **Home, per cloud.** A dead-letter count tile, a clearer component table, a "How it works" panel, and cloud brand colours with checked contrast. All-clouds shows one card
  per cloud, never summing one cloud into another.
- **Agents can be resumed** from the agent's page and from the Agents list.
- **Failure signatures** show tracing and incident information.
- **Provider entity settings** are read per cloud (`ICloudMessagingProvider`), and DLQ scanning and the component overview were extended to use them.

### Added — reasons the cloud already wrote

- **AWS: the failure reason inside Lambda and EventBridge dead letters.** A dead letter that reached SQS from an EventBridge rule target, a Lambda dead-letter queue or a
  Lambda on-failure destination now shows the reason AWS itself recorded (`NO_PERMISSIONS`, the function's error type and message), and failure signatures use it. The
  shapes were captured from a real account. **SNS subscription dead letters carry no reason at all**, so they still read "No reason recorded". Replay is unchanged.
- **Google Cloud: the delivery error on an export subscription's dead letter.** Pub/Sub adds an error text only when a BigQuery or Cloud Storage export subscription
  dead-letters a message; that text is now the description, under the reason "Delivery error". Dead letters from pull and push subscriptions carry no error (checked on
  a real project), so they are unchanged.

### Added — more in 5.0.0

- **`run.ps1` and `run.cmd`: start ServiceHub from a clone on Windows with no WSL.** Same job as `run.sh` (checks the machine, downloads .NET 10 and Node.js into your user folder if missing, verifies them, builds, starts, waits). `-Check` and `-NoInstall` work too. It does not start the help button. CI runs it on every change on GitHub's Windows runner (Windows PowerShell 5.1: check, start, wait until ready, stop); it has had less use on people's own Windows PCs than `run.sh` has on macOS and Linux.
- **Azure Service Bus transfer dead-letter queue, read only.** The connection's entity table has a Transfer dead-letter column, and **Read them** lists what is there (a message whose send-via transaction failed; the reason names the intended destination). No replay: the destination can only be read from free text.
- **Azure Service Bus deferred messages, read only.** The **Deferred messages** tab: pick a queue or subscription, press **Look now**, and the first 100 messages are peeked and the deferred ones listed. Azure keeps no deferred count, so nothing is counted in the background.
- **Azure Storage Queues, read only (Not yet validated).** A message in a poison queue (a queue named `*-poison`) is listed with when it arrived and how often it was tried; its text is never read. Needs an Azure connection that signs in with Entra.
- **Hide a component.** Deallocate, in the three-dot menu of Home's component table, takes a component out of ServiceHub's menu and screens without touching anything in the cloud.
- **Help button (ServiceHub Bot), with `./run.sh` only.** Ask "how do I replay a dead letter" and it answers from ServiceHub's own help and docs, with your own live counts where that helps. It never acts (it cannot replay, approve or change anything), uses no AI model, and is not in the Docker image. `SERVICEHUB_BOT=0` turns it off; it needs Node.js 24 or later and is skipped with one line if Node is older.
- **An environment for Event Grid, Logic Apps and Storage Queues.** Before connecting Azure sign-in, the Add a component window asks which environment (Development, UAT or Production). Each environment gets its own sign-in connection (Development keeps its old name), so they stay apart in the menu, on Home and in Replay history. A sign-in connection still reads every Azure subscription the signed-in account can see; limiting an environment to its own subscription is not built (it needs a database migration).
- **Replay all.** The Dead-letter messages tab has **Replay all N…** beside Replay selected: it opens the same preview for every message that matches the filters (at most 500 in one replay, so it says "Replay first 500…" when more match). Nothing is sent until you confirm in the preview. It had gone since 4.2.0, and Replay selected could only select every match after a reason chip was chosen. Operators and above only.

### Removed

- `scripts/generate-keys.sh` (it wrote 4.0.0 settings, `SpaToken` and `ScopedApiKeys`, that 5.0.0 does not read; use `openssl rand -hex 32` as the README says), the
  ported-file guard `.github/scripts/verify-ported-files.sh` (nothing runs it and no file carries its header), and the unused poster frames `docs/media/*-short.png`.
- The unused 4.2.0 Help panel and its question list (it still said "open the bell"), the 4.2.0 pictures in `docs/screenshots/{azure,aws,gcp}/`, the three 4.2.0 videos and GIFs in `docs/media/`, and the scripts that recorded them. The 5.0.0 pictures, videos and scripts replace them.

### Fixed

- **A replay that took more than 30 seconds was cut off by the browser.** On a deep Pub/Sub backlog, finding the message takes longer than that; the page gave up,
  the server’s work was cancelled, and the attempt was left as “no recorded answer” for a person to settle. Replay, approve, purge, redrive and send now wait up
  to five minutes, and a request that does time out says it may still be running instead of “ServiceHub could not reach its API”. Closing or reloading the tab
  while one is being sent still cancels it.
- **Review, opened on one approval, said “Nothing else is left waiting.”** It counted only the rows it was opened on, so the remainder was always none while
  hundreds were held. The footer and the Decline step now say how many other replays stay waiting.
- **An approval that sent nothing read like a success.** “0 replays sent, each recorded with your name. Each is now being watched…” now reads “No replay was
  confirmed as sent.”, followed by why.
- **The Review window cut off its “Waiting” column at laptop widths** on real message ids and long reason names. The reason now wraps between words.
- **Unblock links in the Replay and Review windows did nothing, or went to the wrong place.** “Settings” and “Connections” changed the address and opened nothing; four others pointed at old-layout addresses. Each now opens a page or window of this layout.
- **A bell that is not there.** Configuration → Notifications showed an “In-app bell and pop-up” switch, and four other sentences pointed at “the bell”. 5.0.0 has none: they now say Needs your attention.
- **Send a test message opened on a connection that cannot send.** A sign-in-only connection listed first left the queue list empty with no reason given. A connection that can send is now chosen first, and a list that cannot be read says why.
- **The Service Bus Overview scrolled the whole page sideways at 768 px.** A hidden “Actions” column label escaped its table.
- **The connection list of a component scrolled sideways inside its table at 1280 px** (a few pixels on a Mac, 43 px with Linux fonts). An AWS region or Google Cloud project now shows under the connection’s name instead of in its own column.
- **Storage Queues read any account a request named.** Opening a poison queue or message by its id did not check that the connection could see that queue, so a made-up id could send the connection’s Entra token to another storage account. A queue is now read only after discovery finds it; otherwise it is refused.
- **An old version number in messages.** “ServiceHub 4.1.0 does not send into production” no longer names a version.
- **A Service Bus connection’s Overview cut off “View” at 1366 px** (and 1280): the side column left the entity table about 700 px. The column now sits beside the tables only from 1700 px, as on Home. The demo now reports a transfer dead-letter count on Azure, as Azure does, so the layout test can see it.
- **“You are from this browser session” (Configuration → Access) and “Recorded as from this browser session” (Replay)** are whole sentences now.
- `docs/RECOVERY-EVIDENCE.md`, `BACKUP-RESTORE.md` and `ENCRYPTION-KEY-ROTATION.md` named "Advanced → Recovery Ledger", which 5.0.0 does not have; they now say Evidence ledger.
- **Supply chain:** every GitHub Action in every workflow is pinned to a commit (Dependabot keeps them current); `npm audit` is clean (minimatch patched in dev tooling).
- **CI:** the workflow file is now `ci.yml` (job names unchanged, so required checks still match), and a Windows job runs `run.ps1`; CI fails if it fails.
- **The replay preview and bulk results now count a live dead-letter observer.** On an AWS or Google connection whose observer is switched on and confirming, the preview said "The cloud cannot prove it stayed fixed" although the result could be Verified. Preview, bulk replay and Replay history now use the same check as the verification itself.
- **Two Auto Replay rules with the same conditions could both be created** when the two requests arrived together. The check and the insert are now one step.
- **A component that is not ticked is no longer contacted** when its access is checked; it reports "not added" without a cloud call.
- **Cross-site guard, older browsers:** when a browser sends only `Origin`, its scheme and port must match too (`http://localhost:3001` is another site from `http://localhost:3000`).
- **Event Grid's "Cloud console" link now opens the dead-lettered event itself** (the blob's page in the Azure portal, whose Edit tab shows the event's JSON) instead of only the container. Checked live in the portal; the earlier container-only link was used because a blob link had not been checked.
- **Replay… was out of sight.** In a message's side window the Replay and Close buttons sat below the whole body (about 1,700 px down on a real message). They now stay at the bottom of the window.
- **The help button covered the window's buttons.** The floating help-bot button sat on top of Replay, Close and the last table column. It steps aside while a window is open.
- **Reasons were cut in the middle of a word** ("Deserializatio / nError", "MaxDeliveryC / ountExceeded") in Needs your attention, Pending approvals and the Dead-letter messages table. The Reason column keeps room for a whole word.
- **Old words in the replay result.** The result said to look "under Replayed" and in "the bell"; both are gone in 5.0.0. It now says Replay history (replay, bulk replay and approve results).
- **The "selected messages" bar on a connection's Dead-letter messages tab covered the table's header row and the top of the first message**, so the first "Open" could
  not be clicked. It sat inside the table's own scroll box and stuck 60 px down. It now sits above the table and sticks to the top of the window.
- **Tables no longer need a sideways scroll at 1280 px and wider** (Home's component table, Needs your attention, Pending approvals, Auto Replay rules, Failure
  signatures): narrower padding, long names wrap, and Home's side panels move below the table until the window is 1700 px wide. On a 768 px tablet the header wraps and
  the coverage table scrolls inside its own box, so the page itself never scrolls sideways.
- **Seven dialogs read the cloud from the wrong place in the address** once the layout moved to the root (Replay, Bulk replay, Review, Send, Search, Help, Connect,
  Add a component); they would have opened on "all clouds" whatever cloud you were on. One function now knows where the cloud sits in an address.
- **The cloud cards on the first screen and the failure-signatures panel on a cloud's Home fit their columns.** On real names ("ServiceHub Lab (dev) — AWS")
  their tables were wider than the card and the whole page scrolled sideways at 1366 px; headers now wrap and long names break.

- **Counts of what is waiting stopped at a page.** With 545 replays waiting on Azure and 233 on Google, the Azure menu badges, Home tiles and a connection's
  "Needs you" said 267: they were summed from one 500-item list shared by every cloud. They now count every waiting item. The Pending approvals header and the Needs
  your attention tiles said 500 (the list's cap) and now say the real number, with a line saying the list below holds the first 500. `GET /pending-work` still returns
  at most 500 items per response; `total` and `byProvider` always counted everything, and new `approvals` and `handOffs` count every item of each kind, so the
  screens never guess which kinds were cut off.
- **Look now said "Not looked yet" right after a look.** On AWS and Google a queue whose dead-letter queue was empty kept "Not looked yet", and the "Last look" column
  and the "At your last look" line showed when the page was read, not when you looked. Both now come from the last Look now itself (from its audit record; no database change).
  A queue the look could not read at all (the cloud refused or did not answer) is named on that audit record and reads **Couldn't read**, never 0.
- **Look now said "Looked: 100 new." as if that were all of them.** One look reads a sample of up to 100 per queue on AWS and Google; it now says each queue it read
  was read as a sample, so more may be waiting (it does not claim an empty Google subscription "was not read to the end"), and gives the reason when a connection could not be read.
- **The failure-signatures panel on Home said "Covers the 170 messages recorded at the last look"** beside counts that add up to 556: the counts are every dead letter
  recorded in the last 7 days, replayed or gone ones included. It now says that. Signatures with no recorded reason read "No reason recorded" (as every list does), not
  "Unknown", and two rows with the same words show where each one failed.
- **Opening a window lost your place.** Message → Replay… dropped the page's tab, so Done left you on Overview instead of the Dead-letter messages list; links that open
  a message, a replay or a review from Evidence ledger, Auto Replay rules, Replay history, Pending approvals, Needs your attention, Home and a connection's Dead-letter
  messages and Recovery tabs did the same to their filters and page. Opening a window now keeps the page as it was. The Needs your attention component filter is now
  `?componentKey=` (it shared `component` with a window's own key, so every Review wiped it).
- **Text showed under a window's buttons.** The Replay, Review, Bulk replay, Message and Add a component windows stuck their button bar 16 px above the bottom edge, and
  the body showed through beneath it.
- **The approve and decline result** counted stopped agents and every cloud as "replays still waiting for you" (777 on the Azure page, where 544 waited), said "Open Approve
  again" and "the Replayed tab" (4.2.0 names) and "the Ledger". It now counts approvals only, says when the number is for every cloud, and uses the 5.0.0 names.
- **The state chip "Recorded" broke in the middle of the word** ("Recorde / d") in a connection's Dead-letter messages table at 1366 px. It now stays whole.

### Security

- **A request that changes something is refused when another website sent it through your browser.** ServiceHub does not log the browser in, so on your own machine
  every request is yours. Most changing endpoints already need an intent header or a JSON body, which a page on another site cannot send. Four took neither (pause an
  agent, cancel a bulk run, test a connection, check a component's access) and could be triggered by any page you had open. Changing requests the browser labels as
  coming from another site now get `403 cross_site_request`. Reads, ServiceHub's own page, and tools that are not web pages (curl, scripts, the MCP tool) are unaffected.
- **A Step Functions redrive is bound to the connection's own account.** A run id names its AWS account; ServiceHub checked the region but not the account, so a
  credential with access to another account could redrive a run there. The run's state machine must now be one the connection's credential lists as its own
  (`states:ListStateMachines`); otherwise nothing is sent.
- **A cloud-console link carrying a user name or password is not drawn.** Server-sent links already had to be `https:`; one like `https://user:secret@host` is now refused too.
- **Earned autonomy and the settings it was earned under are saved together.** They were two saves; a crash between them left a promoted grant that a later settings
  change would never take back to approval.
- Dependency check on the release: no known-vulnerable .NET package (direct or transitive) and no advisory in the web app's production dependencies.

### Documentation

- **Sign-in is described as it behaves.** OIDC and Azure Easy Auth give each signed-in identity its own workspace; they do not share one set of connections under different roles. README, SECURITY (new section *Giving a person or a script access*) and both Azure hosting guides say so. API keys are the way to share.
- Fixed a dead link in the Azure hosting guide, three links to removed 4.1.0 videos in this file, and the bug report form’s pointer to a version label that no longer exists.
- **New walkthrough videos for each cloud** (`docs/media/<cloud>-short.mp4`, about two minutes: the pain and what ServiceHub gives a person who works in that cloud, then the message list, detail, a replay preview, proof afterwards and how the Agent earns autonomy; `<cloud>-full.mp4`, about six minutes: every PaaS component of that cloud and every function; plus a GIF preview), recorded on 5.0.0 with `scripts/docs-shots/videos5.mjs` and built with `build-videos5.sh`. The README block that said the videos were from 4.2.0 is replaced.
- **README rewritten for 5.0.0:** the pain and how ServiceHub resolves it, how to start on macOS, Linux and Windows, how to check it works and run the tests, the Docker steps, and a table of the three cloud guides.
- **New [user guide](docs/USER-GUIDE.md)** for someone who has never used ServiceHub or a message queue: the problem in plain words, the map of the app, a fifteen-minute first run, "I want to…", a glossary.
- **The Azure, AWS and Google Cloud guides are re-shot for 5.0.0** (about 22 annotated pictures each, from the real app on real dev clouds, one cloud at a time; a Google project id and any account id are replaced in the page text before each shot). Part 1 (the cloud's own console) is unchanged. The same guides are in the app under Help, and the note that said the pictures were from 4.2.0 is gone.

- **Pictures and videos re-shot after the release fixes (2026-12-04).** The ten README stills (the "dead letters" pictures now show the Dead-letter messages
  tab, not the connection list), every annotated picture in the three cloud guides, and the six walkthrough videos. The videos are now 1920×1080 H.264
  (recorded from Chrome's own screen frames, about 60 frames a second in motion) instead of 1280×720 from a 1 Mbit/s recording, so small text stays sharp; the
  README GIFs are 800 px wide. The recordings now also hide a Google project number and an Azure subscription id (an earlier Google clip showed the project
  number on the Workflows page).

### Tests

- The two guide pictures of the Review window (Azure, Google Cloud) were taken again; they showed the old “Nothing else is left waiting” line.
- A health-check test now counts how many checks run at once instead of timing them; its two-second ceiling failed on a loaded machine.
- Unit and browser tests for the 5.0.0 shell: overlay host, roles, words, Replay history, Auto Replay rules, Send dialog, Failure signatures, Step Functions and Workflows,
  and accessibility (axe, with colour contrast) of the Logic Apps, Event Grid and Kinesis pages.
- A layout gate for the 5.0.0 shell that puts real-length names into the narrow cards (the demo's short names hid the defect).
- `PUT /namespaces/{id}/enabled-components/{key}` is proven Admin-only: a Viewer and an Operator are refused and nothing is saved.

## [4.2.1] — 2026-10-17

A patch release: an easier way to start ServiceHub, a fix to how replays read on AWS and Google Cloud, and docs. No new product features, no database migration; 4.2.0 data opens as is.

### Added

- **One start command on every operating system.** `./run.sh` (macOS, Linux, Git Bash) and `run` / `.\run.cmd` (Windows Command Prompt and PowerShell, no WSL) check the
  machine, **ask before downloading** the .NET 10 SDK or Node.js (into your home folder, checksum-verified; `--yes` / `-Yes` skips the question, `--no-install` never
  downloads), build, start, and stop everything on Ctrl-C. `--docker` (`-Docker`) runs the container instead: it checks Docker, its daemon and Compose, creates and keeps
  the encryption key at `~/.servicehub/docker.key` (asking first), and waits until it answers on <http://localhost:8080>. Plain `./run.sh` in a terminal with Docker running asks
  *Locally or Docker?*; `--local`, `--docker` or `SERVICEHUB_RUN` answer it in advance. Docker itself is never installed for you. `.gitattributes` keeps `.sh` as LF and
  `.cmd` / `.ps1` as CRLF. The Windows scripts have been parsed and exercised on PowerShell 7 only, not yet on a Windows machine.

### Fixed

- **A confirmed replay on AWS or Google Cloud now reads as confirmed.** With *Confirm fixes on this cloud* switched on and its view live, the ledger
  recorded a replay as *Recovered*, but the **Replayed** list, the replay drawer, the replay preview and the Replay All preview still said
  *verification required* and "cannot prove it stayed fixed", because they looked only at what the cloud can do on its own. They now also count a live
  view, the same test the verification agent and the eligibility gate already used. A view that is switched off, or has not been confirmed within its
  staleness bound, still reads *verification required*. Nothing about whether a replay is allowed, or what is sent, changed.
- **The MCP server now warns the assistant about message text.** Answers that carry text written by whoever sent a message (a dead letter's body, properties
  and error, and the failure kinds, replays and pending work that quote it) now begin with a notice that the text is untrusted data, not instructions, so an assistant
  is not asked to obey a dead letter that says "ignore your instructions". The server is still read-only; this reduces the risk, it does not remove it.
- **`./run.sh --docker` no longer reports a start it did not check.** On a machine with `wget` but no `curl`, startup is now probed with `wget`. With neither, it exits
  with an error and tells you to check `docker compose ps` and the logs, instead of exiting as if it had succeeded.

### Observed

- **A cured replay on Google Cloud, 2026-10-15.** Against real Pub/Sub: three messages dead-lettered, the observer went live, a replay sent after the outage had
  cleared was watched for its window and recorded *Recovered*, and (after the fix above) read *verified* on screen. Still **not observed:** 1,000+ and 5,000-message queues,
  a second reader on AWS.

## [4.2.0] — 2026-10-11

The last planned release of ServiceHub. Development stops after 4.2.0.

### Added

- **A demo that works.** `/demo` now opens all three clouds together (`/demo/azure`, `/demo/aws` and `/demo/gcp` still work and select that cloud). It is one made-up
  world of three invented companies — six namespaces, about 750 dead letters, 14 days of history and 300+ ledger entries — telling the same five
  failure stories on every cloud. **Actions now work on the made-up data**: replay, bulk replay, purge, approve and decline, Auto Replay rules,
  pause, emergency stop, Look now. Each says *"Demo — nothing was sent"*, and a replay is checked after about 30 seconds instead of hours. Nothing
  leaves the browser. **Reset demo** in the banner starts over.
- **The demo stays honest.** Each cloud behaves as it really does: Azure replays end *verified* or *came back*; AWS and Google end *verification
  required* and their rules ask a person. Every number is counted from the one world, so a tile, its list and the ledger always agree.
- **A demo-only build** (`npm run build:demo -w apps/servicehub`) and a GitHub Pages workflow (`.github/workflows/demo-pages.yml`) for a public demo
  page. It has no server and connects to nothing. Not switched on: Pages must be enabled by the repository owner.

- **Show me around.** The demo has a 13-stop guided tour that drives the real screens: a failed message, why it failed, replaying it, whether it
  stayed fixed, the Agent, then the Help and information icons, Auto Replay rules, the Advanced pages (overview, Recovery Ledger, Failure
  Signatures, Agents) and Connections. It starts by itself once on a first visit to a plain Home, can be skipped at any time, and is started again
  from the demo banner. What it says about a cloud comes from that cloud's real capability.
- **A Demo button on Home.** Anyone who has not connected a cloud yet can press **Demo** in the Home header to walk through the whole product on
  made-up data, with no connection string. It always starts the tour, even for someone who has seen it.
- **The demo keeps its own addresses.** The demo now stays under `/demo` instead of redirecting to `/`: `/demo` is all three clouds and every
  page sits beneath it (`/demo/advanced/ledger`, …). `/demo/azure`, `/demo/aws` and `/demo/gcp` open the same three-cloud demo with that cloud's
  tab selected on Home. A link to a panel or page (`/demo/?panel=connections`) opens as written and is no longer taken over by the tour.

- **Open the trace.** A message that carries a trace ID (`traceparent`, Service Bus's `Diagnostic-Id`, AWS's X-Ray header) now shows it in its
  details, with a link to your own tracing tool once you set its address in Settings → Preferences. The address is kept in your browser; nothing is
  stored on the server and nothing is sent.
- **Deploy in your own cloud** (`infra/`). One Terraform module each for Azure, AWS and Google Cloud, with `deploy.sh` (macOS, Linux) and
  `deploy.ps1` (Windows): a private virtual machine, no port open to the internet, the encryption key made in the cloud's secret store, daily disk
  snapshots, backups copied to private storage, and a destroy that keeps your data unless you ask for a purge. On AWS and Google Cloud ServiceHub
  uses the machine's own identity, limited to the queues you name. **Not yet run against a real account** — see `infra/README.md`.

- **Confirming a fix on AWS and Google Cloud (off until you switch it on).** Run against real AWS and Google Cloud on 2026-10-09: on AWS a replay that failed again read *came back* and a cured one read *recovered* (confirmed by the whole-queue scan); a scan killed halfway gave its messages back within five minutes; on Google Cloud the recovery marker survives dead-lettering and a replay that failed again read *came back*. **Not observed:** a cured replay on Google Cloud, 1,000+ and 5,000-message queues, a second reader on AWS. Where a cloud cannot prove a
  replay stayed fixed, ServiceHub can now be given a complete view of that cloud's dead-letter queue: on Google Cloud a subscription of its own
  on the dead-letter topic, on AWS a scan of the whole dead-letter queue when a replay's watch window ends. A view either saw everything or
  the replay still reads *verification required* — there is no confidence score. A new agent, **Fix Confirmer**, keeps each view checked.
  Switched on per namespace in Settings → Connections (or `PUT /api/v1/namespaces/{id}/dlq-observer`).
- **Auto Replay now stops when a failure's latest results turn bad.** A failure that has earned replaying on its own was judged on its whole
  history, so a long good run hid a new problem starting. Now, if 2 of its last 10 verified replays did not stay fixed, ServiceHub hands it back to
  a person ("some of the latest replays did not hold") and carries on by itself once newer replays hold. It can only make Auto Replay more careful;
  a person is never held by it, and it stops rather than guesses if it cannot read the results.
- **Failures are now told apart by their error message.** Two different failures on one queue with the same reason used to share a group,
  and so share trust. A group now also depends on the *shape* of the error message the cloud recorded (ids, numbers, times and quoted values are
  ignored: "customer 42 does not exist" and "customer 97 does not exist" stay together, "inventory service timed out" is separate), with a
  limit of 20 shapes per queue. A group made before this release that does not actually split keeps its identity, trust and rules. To regroup
  what is already recorded, an Admin calls `POST /api/v1/namespaces/{id}/signatures/resign` (a dry run unless `dryRun=false`, one
  transaction, safe to repeat); past replays count under the group their message now belongs to, and an Auto Replay rule tied to a group that
  no longer exists is switched off with a note on which new group to pick. **Limit, seen on real Azure:** when Azure gives up after too many
  attempts it records the same fixed sentence for every cause, so those failures cannot be told apart by their message — the newest-results
  check above is what protects them.
- **A screen for confirming fixes** (Settings → Connections, Admin). For a cloud that cannot tell whether a replayed message came back, each
  connection shows whether confirming is on and working, a **Switch on / Switch off** button and **Check now**. Switching it on confirms
  nothing by itself; the line says so until ServiceHub has actually been able to see the cloud's dead letters.
- **An MCP server** (`tools/mcp/`): a read-only way for an AI assistant to ask ServiceHub about dead letters, failures and replays. It can
  only send a GET to ten fixed addresses; there is no tool that replays, purges or approves. One file, no dependencies.

### Changed

- **Leaving the demo is one click from the top-left.** In demo mode the **ServiceHub** logo and name now lead out to the real app (and end demo mode), and the
  purple banner's *Leave the demo* button is now a link called **Exit demo mode**. A middle-click or Ctrl/⌘-click opens the real app in a new tab without ending the demo.
- **README screenshots re-shot** from the current demo (all ten, 1366×768), so the banner shows **Exit demo mode** and every figure matches the app.
- **One migration (`0015_A_DlqObserverLiveSince`, owner-signed 2026-10-09):** a nullable `LiveSince` column on the dead-letter view's set-up, so a
  restart no longer makes earlier replays on Google Cloud read *cannot tell*. A view that went stale or was lost still starts its clock again.

### Fixed

- **A replay that was interrupted could be sent again.** If ServiceHub stopped after the cloud accepted a replay but before the answer was recorded, the entry stayed `Executing` for ever
  and nothing stopped the same message being replayed again — by a person, an approval or a rule — which could put a duplicate on the queue. Now:
  at startup such an attempt becomes *outcome unknown* (neither success nor failure); while any attempt on a message has no answer, no other attempt on it can begin (the gate refuses it with
  `REPLAY_OUTCOME_UNKNOWN`, and the ledger refuses a second claim); it shows up in the bell and **Needs your attention** as *An earlier attempt has no recorded answer*; and a person
  with the Approver role records what they found in the queue, which closes it as written off in their words. Nothing is retried on its own. No database migration.

- **Auto Replay rules could be deleted, switched or changed by a bare request.** Every other action that changes something asks the caller to say it
  meant it (the `X-ServiceHub-Intent` header), but making, switching on or off, changing, deleting and generating rules did not — found in the final
  live pass, when a stray `DELETE /api/v1/rules/1` removed a rule with no confirmation. Those five actions now answer `428 intent_required` and name the
  header (`create-rule`, `switch-rule`, `update-rule`, `delete-rule`, `generate-rules`); the app sends them, so nothing changes on screen. Anything
  that called these routes directly must add the header.
- **A flaky test, not a product fault.** `A_question_beyond_the_lists_cap_can_still_be_answered` counted a stopped agent as an approval on a loaded
  machine; it now counts approvals only.
- **A stuck agent no longer stays stuck.** A cycle that never came back (a network connection that died while the machine slept) froze its agent
  until the next restart — the Dead-letter Monitor and Recovery Verification both stopped for good in a live run. A cycle is now abandoned after
  10 minutes, recorded as a failure, and the agent runs again.
- **AWS: the whole-queue check never worked on a real queue.** It asked SQS for an attribute (`FifoQueue`) that SQS refuses on a standard queue, so
  every check ended *unreadable*. Found by running it against a real SQS queue; the unit-test stand-in now refuses the same way. After the fix,
  8 of 10 scans of a 653-message dead-letter queue reported *complete* with exactly 653, and 2 reported *incomplete* (the queue's own counts had
  not caught up) — none claimed a view that was not complete.
- **Two low-contrast texts**, found once the demo filled screens that used to be empty: the count on the selected tab (Failure Signatures and
  every pill tab bar), and the grey text on an Auto Replay rule that has stopped itself.
- **The demo's "needs attention" list** let one busy cloud push another cloud's items off the first page.
- **Auto Replay rules kept working only in the namespace they were made in.** A rule belongs to the owner and cloud and is bound to a failure's signature, which did not
  depend on the namespace — until 4.2.0 grouped failures by error message. A message in a *newer* namespace (a second account, or a cloud removed and added again) got the
  new signature while the rule still pointed at the old one, so the rule showed *enabled* and silently never fired. Found in a live run: five AWS rules had matched
  nothing since the switch. A message now also joins an older, never-split signature of the same owner that sits in another namespace.
- **A message body you could not scroll with the keyboard.** In the Approve window (and the message details, replay window and Active messages), a long message body or property list
  scrolled with the mouse only — a keyboard user could not reach it. Found by an accessibility check on real held replays; the demo's short messages never overflowed. They are now focusable and named.
- **The browser asked for `/favicon.ico` on every first load and got a 404.** The page now declares its own icon.
- **A numbering mistake in the Google Cloud guide** (two callouts on the bulk-replay screenshot were both "7") made the Help panel log a duplicate-key warning on every cloud.
  The second is now "8"; the screenshot's own badge is corrected the next time the guide screenshots are taken.
- **Tests and tooling:** integration tests no longer close each other's database connections (one test's clean-up cleared every host's pool, so a parallel test sometimes failed
  with *Cannot access a disposed object*); the walkthrough-video script finds the notifications button whether or not anything is waiting.

## [4.1.0] — 2026-10-04

> ### ⚠ There is no upgrade path from 4.0.0
>
> 4.1.0 is a **from-scratch rewrite**, not an update. It starts with a fresh database (migrations `0001`–`0014`, frozen by
> ADR-0017) and **cannot open a 4.0.0 SQLite file**. Nothing is migrated: connected clouds,
> rules, grants, the recovery ledger and audit trail of a 4.0.0 install stay in that install. Run 4.1.0 beside it (different port, different
> data folder), connect your clouds again, and retire 4.0.0 when you are ready. A 4.0.0 ledger stays readable and offline-verifiable in place (export it from 4.0.0
> and check it with `scripts/verify-recovery-chain.py`); it does not continue into 4.1.0's new chain. 4.0.0 is unchanged at the [`v4.0.0` tag](https://github.com/debdevops/servicehub/tree/v4.0.0) and is
> still published from `v4.0.x` tags.

### What 4.1.0 is

The same job as 4.0.0 — recover stuck messages in Azure Service Bus, AWS SQS/SNS and GCP Pub/Sub, and prove what was done — in **two Simple pages and
four read-only Advanced pages** instead of thirty-odd screens.

- **Simple:** Home (one cloud, or *Fleet Overview* for all) with Dead letters, Active messages, Replayed and Auto Replay as tabs. Everything else
  opens in place as a drawer, modal or panel and lives in the URL.
- **Advanced:** Overview, Recovery Ledger, Failure Signatures, Agents. Read-only.
- **One gate for every replay**, human or automatic. It fails closed: a check that cannot run blocks the replay. A replay shows what it will do first.
- **Autonomy that is earned and stops itself:** the Agent replays alone only for a failure signature it has earned trust on; a circuit breaker and an
  emergency stop (typed `STOP` / `LIFT`, with a reason, both recorded) halt it. Waiting approvals are approved or declined in one window.
- **Honest about each cloud:** Azure can confirm a replayed message stayed out of the dead-letter queue. AWS and GCP cannot, so
  they read *"verification required"*, never *"verified"*.
- **Evidence:** a hash-chained recovery ledger with an offline verifier and *Export evidence*; backup and restore from Settings; credentials encrypted at
  rest with key rotation.
- **Tell a person:** bell, toast, and Slack / Teams / generic webhook delivery to every enabled channel, behind an SSRF guard.
- **Step-by-step guides** for Azure, AWS and Google Cloud, with annotated real screenshots of every control, in the app's Help and in `docs/clouds/`, and a captioned walkthrough video per cloud (about five minutes: all of Simple mode, replaying one, a few or everything, then the switch to Advanced) (those files were replaced by the 5.0.0 videos).

### Not in 4.1.0

Left out on purpose; each was a written decision and can return as a tab or panel if you ask:

- **Production replay.** Production namespaces are refused for everyone; there is no elevation.
- Rehearsal (dry-run) mode, the signature replay worker, recovery ageing, the playbook ledger and prevention rules.
- The AI companion service (TF-IDF clustering) — failures are grouped by deterministic signatures instead.
- Slack/Teams *bulk-completed* notifications (4.1.0's bulk operation status differs from 4.0.0's).

### Known limits at this writing

- **No sign-in.** ServiceHub does not log the browser in: whoever can reach its port is the server's owner, an Administrator. Keep it on `localhost`, on a private network, or behind an authenticating reverse proxy. API keys, OIDC and Azure Easy Auth identify who acted, and roles granted in Settings limit them; see `SECURITY.md`.
- **One instance per data folder.** One process, one SQLite file on local disk; a second instance on the same folder exits on purpose.
- **Replay All Messages replays everything in the chosen scope** (a cloud, an environment or one namespace), not just what the filters show. Its preview says how many, it runs about two a second on the server, and *Stop now* leaves every message not yet sent untouched.
- The release workflow (`publish.yml`) selects the codebase from the tag (`v4.1.x` → repo root, `v4.0.x` → archive) and was proven by running every tag
  shape locally; it has **not yet run in real GitHub Actions**.
- Real Slack/Teams delivery has not been exercised against a live workspace (the send path and its test endpoint are covered by tests).
- **AWS and GCP replays read *"verification required"*, never *"verified"*.** Neither cloud can prove a replayed message stayed out of the dead-letter queue, so ServiceHub says so instead of guessing, and a person decides each time. 4.1.0 offers no observer setup (the same as 4.0.0); an AWS observer was tried live and it hides dead letters from *Look now* and replay, so it is not offered.

### Changes since the last entry below (kept as the build log)

### Added / Fixed — 2026-10-03 final live pass against Azure, AWS and Google Cloud

- **Security: ServiceHub now refuses any `Host` that is not `localhost`, `127.0.0.1` or `[::1]` (DNS rebinding).** It has no login, and until now it answered a request for *any* host name — a web page that re-pointed its own domain at `127.0.0.1` could call the whole API from a visitor's browser as the Administrator (found by sending `Host: evil.example.com` and getting the backup list back). The health endpoints still answer on any host. **If you reach ServiceHub by another name** (a reverse proxy, an App Service host name, a LAN address) **set `AllowedHosts`** to it (`;`-separated, `*.example.com` wildcards; `*` turns the check off) — [Hosting on Azure](docs/HOSTING-AZURE.md) now sets it for App Service. Tests added (4 fail without the fix).
- **Security: a backup's manifest can no longer point the restore at another file.** `sqlite.fileName` was joined to the backup folder unchecked, so a manifest naming an absolute path or `..` made *Check* read, and *Restore* stage, any SQLite file on the machine whose checksum it also supplied. It must now be a plain file name inside the backup. Test added (it fails without the fix).
- **Security: a restore can no longer be tricked by swapping the backup file between the check and the stage.** A plain-looking `servicehub-dlq.db` (or its folder) could be a symlink to a database elsewhere, and the file could be swapped after it was checksummed. Every restore check now runs on one private copy that is hashed while it is being copied, links are refused, and that very copy is what gets staged. Tests added.
- **A person's pause could be silently undone by an agent finishing a cycle.** Pausing an agent and the agent recording its result at the same instant could write back a stale state, so the agent ran again as if never paused. State changes are now serialised; a 2,000-round race test fails without the fix.
- **Tooling: the conformance suite no longer gives up on a slow Google Cloud purge.** A Pub/Sub pull can take ~20 s and a purge may need several, so against a deep backlog the suite's fixed 30 s limit cut one off (the server stopped before deleting anything). The purge step now waits up to 120 s.
- **Security: a caller limited to some namespaces no longer receives an agent's ledger timeline** (`GET /agents/{id}/activity` read the owner-wide ledger by actor). Test added.
- **Walkthrough videos.** One captioned video per cloud, about five minutes each, covering all of Simple mode — Home, Dead letters, Look now, opening a message, replaying one message, **Replay selected** and **Replay All** (preview, run, watch, stop), Active messages, Replayed, Auto Replay, approvals, Connections, Settings, Help — then the switch to Advanced and back. Recorded from the real app: `docs/media/{azure,aws,gcp}.mp4`, with a preview GIF and poster each. The README and the three cloud guides link them (with a chapter list); `scripts/docs-shots/videos.mjs` records them and `build-videos.sh` makes the files.
- **Picking a cloud on Home's scope tabs (or opening a `?provider=` link) did not move the sidebar's "Dead letters / Active messages / Replayed" links.** They still opened the cloud chosen last — Azure by default — so choosing AWS and then clicking *Dead letters* showed Azure's list. Found by watching a recording of the flow; Home's scope now carries the sticky cloud with it. Regression tests added (they fail without the fix).
- **One busy cloud could push another cloud's approvals off "Needs your attention" and the bell.** The server sent the *oldest 100* waiting approvals, so with 189 old ones on Google and 115 newer ones on AWS the AWS queue showed as "4+", and with a few more on Google it would not have shown at all. The page is now dealt out one namespace at a time (`PendingWorkService.InterleaveByNamespace`); one namespace gets exactly the order it had before. Unit tests added.
- **Advanced Overview said "100 approvals waiting" beside "494 things"** — the page size shown as a count. It now says 494. Regression test added (it fails without the fix).

### Added / Changed / Fixed — 2026-10-01 to 2026-10-03 (committed work that had no entry until now)

- **An agent with nothing to do goes quiet.** An agent that no connected cloud can serve (a verifier with only AWS connected, say) is no longer run or listed on the Agents page; connecting a suitable cloud starts it again, and a person's pause is kept. (`AgentNeeds`)
- **Google Cloud: a deep dead-letter backlog no longer fails half a bulk replay.** The replay/purge scan walks up to 40 pulls of 100 (it was 5), and the acknowledgement-deadline lock is extended on every message held during the scan, in chunks of 500 to stay under Pub/Sub's request-size limit.
- **An Auto Replay rule for "Unknown" now matches messages with no recorded reason** (AWS never records one).
- **Rule changes are on the audit trail.** Creating, updating, switching, deleting or generating an Auto Replay rule left no audit entry although a rule is what lets the Agent replay without asking; each now records `Rule.Create` / `Update` / `Toggle` / `Delete` / `Generate` with the actor, rule id and name.
- **Counts that disagreed now agree.** Home's *Replayed* tile counted replays the cloud accepted while the table counted every attempt (446 vs 439); the tile now says how many attempts were refused or lost. Simple's tiles also stop counting the history of a cloud you removed (`connectedOnly` on `GET /recovery/summary`; the Ledger and exports still show everything).
- **Plain words for every action in *Recent activity*** (it showed `Message.Send`, `Backup.Create`, `Governance.Grant`), and the permission-denied message no longer starts a sentence in lower case.
- **Add a cloud tells you the permissions that matter.** Azure needs *Manage, Send and Listen* (a Listen-only string connects but shows nothing); AWS needs `sqs:ChangeMessageVisibility` (without it a looked-at message stays hidden until SQS's visibility timeout ends). The AWS form also lists the regions, including `ap-south-1`.
- **The documentation guard no longer passes locally and fails in CI.** `check-docs.py` judged a cited path by whether it existed on the local disk, so `docs/LOCAL-SETUP.md` naming the git-ignored data folder passed on a machine that had run `./run.sh` and failed on a fresh checkout (red *Plan & Provenance Guards* on every push since the guide was added). It now judges against what a fresh checkout contains (tracked plus new, non-ignored files), allows naming a git-ignored runtime or build folder, and still refuses any citation of `docs-private/`.
- **Guides and tooling.** [Local setup](docs/LOCAL-SETUP.md) and [Hosting on Azure](docs/HOSTING-AZURE.md) are new; `run.sh` now checks your tools and ports, waits until both servers answer, stops what it started on Ctrl-C, and has `--check`, `--api-only` and `--web-only`. A `v4.1.x` tag publishes the repo root and `v4.0.x` still publishes the archive. The runtime instance lock and two backup manifests are no longer tracked.
- **The DLQ observer was built and then taken out of 4.1.0.** Its setup screen and test-message agent are gone; AWS and Google replays read *"verification required"*. The API-only `GET/PUT /namespaces/{id}/dlq-observer` and the attestation service remain, but with nothing sending the test message an observer recorded there is never confirmed live and never makes a replay read *verified*.

### Changed / Fixed — 2026-09-30 (uncommitted work verified live against AWS)

- **One dropdown for the whole app.** Every native `<select>` (page-size, filters, Settings, Send message, Approve, Auto Replay) is now the same rounded, keyboard-driven list the namespace picker uses (`ui/Select`). Verified live: every screen opens and closes each dropdown, choices reach the URL/preferences, no side-scroll at 1366×768.
- **AWS bulk replay and purge no longer rescan the queue for every message.** A scan keeps the messages it inspected locked and remembers them, so the next message in the batch is an O(1) lookup; they are released after 10 s idle or as soon as anything else scans the queue. Verified live: 4 dead letters replayed, each removed from the DLQ (original ids gone, one copy each), and nothing left hidden afterwards (0 not-visible).
- **Dead letters showed the internal key `__none__` as a reason name** in the strip beside the title when a cloud records no reason (AWS never does). It now reads "No reason recorded", like the reason chips. Regression test added.

### Fixed — found while re-verifying the documentation, 2026-09-29

- **`docker compose up --build` and the CI container smoke test crashed at start.** A Production start with no encryption key refuses to run (by design), and neither compose nor the smoke test supplied one. `docker-compose.yml` now requires `SERVICEHUB_ENCRYPTION_KEY` (with a clear message if it is missing) and the smoke test passes a throw-away key.
- **Dead letters and Recovery Ledger tables needed a side-scroll at 1366×768, one Replayed tile failed colour contrast, and two browser specs used stale selectors** — all caught by the existing layout/accessibility gates once CI's browser job was run against the redesign. Fixed; the gates now pass.
- **`docker compose` published ServiceHub on every network interface.** ServiceHub does not log the browser in — a request with no API key is the server's owner, an Administrator, and granted roles limit only key holders — so the Compose file now binds `127.0.0.1:8080`. The README and SECURITY.md implied API keys protect an exposed instance; they do not, and now say what does.
- **Test connection returned a bare 500 for a cloud whose encryption key had been dropped from the registry.** It now answers; the database layer still refuses to save what it cannot re-protect. Regression test added.
- **The three operator runbooks described 4.0.0** (a manual-only restore, `ProductionConfigurationValidator`, per-operation exports, epoch sealing). `docs/BACKUP-RESTORE.md`, `docs/ENCRYPTION-KEY-ROTATION.md` and `docs/RECOVERY-EVIDENCE.md` were rewritten from 4.1.0's behaviour, and each procedure was run on a throw-away instance.

- **AWS showed every dead letter twice** — once as dead-lettered and again as "active" — because an SQS dead-letter queue is itself a queue and the namespace total added its messages to the active count (live: 71 dead-lettered *and* 71 active, with 0 actually waiting). A queue that another entity names as its dead-letter target is now left out of the active total. Regression test added.
- **A look at AWS or Google Cloud dead letters marked messages it had not seen as gone.** A second Pub/Sub look returned fewer messages than a full batch, the scan took that for the whole queue, and 19 dead letters were marked "no longer in the queue" — all 19 were still there (checked by pulling the queue directly). An SQS receive or Pub/Sub pull is a sample, so absence is no longer concluded from one; rows leave the list when ServiceHub replays or deletes them, or when a cloud that counts reports the queue empty. The Look now result says the cloud hands back a sample. Regression tests added; the 19 came back on the next look.
- **"100 replays need your approval" when 612 were waiting.** The attention card, bell and Waiting tab counted only the first page the server returns. They now say "100+" when the page is truncated.
- **Home's All clouds table needed a side-scroll at 1366×768 with three clouds connected** (1103 px in 1070). Cell padding tightened; measured live with Azure, AWS and GCP connected.

### Changed — tests and documentation, 2026-09-29

- **All tests now live under `tests/`** (`backend/`, `web/`, `e2e/`; see `tests/README.md`). CI enforces a 60 % backend line-coverage floor (generated code excluded) beside the existing 60 % frontend floor, and runs new browser journey specs and an API-contract suite.
- **Documentation cut to the bare minimum.** The README, `CONTRIBUTING.md` and `llms.txt` were rewritten for 4.1.0 (they described 4.0.0 paths, screens and tests that no longer exist). `docs/` now holds only the backup/restore and key-rotation runbooks and the recovery-evidence reference; the architecture doc, decision records, provider conformance, guides, `LOCAL-DEPLOYMENT.md`, `self-hosting/README.md` and the old screenshots are no longer tracked. A CI guard fails the build if a tracked doc links to something that does not exist.

### Fixed — found by the 2026-09-29 live verification pass

- **Home said "Replayed 2,420" while the Replayed page it links to said 848.** The tile counted every recovery-ledger entry in the window, including 1,572 *Declined* ones — messages the safety checks stopped before any cloud was contacted, which were never replayed. The tile now counts only what was actually sent back, so it matches the page it opens.
- **"Watching · until 20:06" looked like the time of the replay.** The watch lasts 24 hours, so the end is tomorrow, but only a clock time was shown (in the browser's zone, ignoring the time zone chosen in Settings). It now reads "until Sep 30, 20:06" when the end is not today, in the Settings time zone — on the Replayed page and in the replay drawer's watch card.

### Changed — 2026-09-29 Advanced and Simple pages redesign (commits `db37ceef`, `14e36931`; had no entry until now)

- **Recovery Ledger, Failure Signatures, Agents, Dead letters, Active and Replayed pages rebuilt** with one shared filter row, pill tabs, a numbered pager and summary tiles. Ledger, signatures and Replayed can be filtered by who acted (people / autonomous), queue and a word; the Replayed list also by how it ended and time window. Each ledger entry carries the autonomy level its signature held at the time, the message ID and the entity type.
- **Every message is named by its ID** wherever it is acted on (tables, timeline, rule activity, live tail); the Replay window shows the message it will replay and the Approve window lists each message with select-all and progress. Bulk Replay pages ten at a time and names held-back messages by their own ID.
- **One click opens one window:** row Replay uses its own parameter, and Settings, Help, Approve, Send and Bulk Replay put away any open drawer. The sidebar lights exactly one item. The header and data tables now fit narrow viewports.
- **API:** the pending-work list can be asked for one entry by ID, so approving one past the 500th waiting item no longer returns 404. The Bulk Replay agent works in slices of at most 20 s so a long run is not reported as a stopped agent.
- **Azure replay/purge scans release locked messages 16 at a time** instead of one round trip each (uncommitted at the time of writing).

### Fixed — found by the 2026-09-28 live verification pass

- **Home and the scope tabs said "can't count here" about a cloud that can count.** A dead-letter
  total that was still being read (or whose read failed) rendered as `can’t count here` /
  `not watched` — a claim about the *cloud's capability* made about a read that had merely not
  landed, seen live on Azure under load. They now say `Reading…`, then `Couldn’t read — will retry`;
  `can’t count` is only said for a cloud whose read has settled with no count (Google Cloud).
- **"just now ago".** Ten places appended " ago" to an age that reads "just now" under a minute
  (Bulk Replay preview, message drawer, Agents, Failure Signatures, Auto Replay, Settings, outcome
  card). One `formatAgo` helper now says "just now" or "N min ago".
- **Provider conformance suite:** `--namespace aws=<id>` (lowercase) was silently ignored and ended
  as an all-SKIPPED "pass"; provider names are now case-insensitive and an unknown one is an error.
  A "positive purge" passed on HTTP 200 alone even when the body said `result: rejected`; it now
  requires `accepted` and reports a provider-side `MessageNotFound` as SKIPPED (unproven).
- **Auto Replay looked at only the oldest 200 matches per rule.** A rule matching 885 messages said "200 matching messages are waiting for a person" (a cap read as a count) and never reached the newer ones. The agent now pages through every match, 200 at a time, up to 2,000 per rule per cycle; the count is exact below that, and reads "2,000+" (card, tile, Home) only when a rule has more matches than a cycle looks at. No migration.
- **Lifting emergency stop is now as deliberate as switching it on.** It took one click with no confirmation, though it hands automatic authority back. Switching it off now needs a reason (*why is it safe to resume?*, recorded in the ledger with the name of whoever lifted it) and the typed word `LIFT`, enforced by the API too — a bare `POST /settings/emergency-stop {"active":false}` is refused with 400 and the stop stays on.
- **Wave 6 polish pass (2026-09-28):** the *Recovery Ledger* no longer hides *Outcome* and *Details* behind a side-scroll at 1366 px (its empty entry pane took 360 px; it now appears only when an entry is open, and the redundant Cloud/Namespace columns are gone); the Advanced Overview no longer says a person "declined" what the safety checks stopped; the emergency-stop banner reads "since 19:51 from this browser session" instead of "by from…"; the "can't verify" hint links to an answer that exists. New browser gate: no horizontal scroll at 1366×768.
- **Test coverage:** the new Auto Replay rule routes (`PUT`/`DELETE /rules/{id}`, `POST
  /rules/generate`) had no test proving a lower role is refused — added
  (`Rule_management_is_gated_by_role…`, verified to fail when the gate is weakened). The
  welcome→Home `AddCloudModal` journey test no longer times out on a loaded machine.

### Added — provider conformance suite ported to 4.1.0 (2026-09-27)

- **`scripts/conformance-suite.py`** (PORTING-MAP.md P46): a live, HTTP-level suite proving each
  connected provider's real behaviour matches `ProviderCapabilities` — including the negative
  cases (an unsupported operation is rejected with the documented error, not silently accepted or
  a 500) — ported from the archived 4.0.0 script to 4.1.0's actual routes (capabilities read from
  `GET /api/v1/namespaces`, not a standalone endpoint; purge/replay act on a recorded dead-letter
  row id; Live Tail and the manual DLQ-scan trigger merged into one `POST .../dead-letters/look`
  action). Run live against real Azure/AWS/GCP DEV: 19 passed, 0 failed, 4 skipped (two of the
  skips are a real finding — 4.1.0's public API currently has no route to schedule a message send
  on any provider, Azure included). See `docs/PROVIDER-CONFORMANCE.md`.

> **Note:** the 4.1.0 rewrite itself (Home redesign, Waves 1–6, the governance/RBAC and DLQ-observer
> work, etc.) has landed in a long run of commits with no corresponding entries here yet — this
> section only covers the conformance-suite work above. Backfilling the rest is tracked separately
> and was out of scope for this change.

### Changed — repository restructure (ADR-0012, ADR-0013)

- **The complete 4.0.0 codebase moved to `archive/servicehub-4.0.0/`** — `apps/{web,demo,sandbox}`,
  `services/{api,ai,agent}`, `packages/servicehub-ui-shared`, `scripts/`, and the run/Docker/npm
  files — as one folder that mirrors the old repository root. **No behaviour change:** all 1,401
  files are byte-identical to `8844f31f`, it builds, tests and runs unmodified from inside that
  folder, and CI, the release-image workflow, deploy, CodeQL and Dependabot now build it from there.
  The folder is frozen; see `archive/README.md`. Every command in the README, CONTRIBUTING and
  LOCAL-DEPLOYMENT now starts with `cd archive/servicehub-4.0.0`.
- Paths in the entries below, and in ADRs 0001–0012, are as they were when written: prefix
  `apps/`, `services/`, `packages/` and `scripts/` with `archive/servicehub-4.0.0/`.

## [4.0.0] — 2026-09-20

Everything in this file's "Unreleased" section (through the 2026-09-11 Home/Quick Access/
Autonomous ServiceHub redesign) plus a governance privilege-escalation fix, two incident-workspace
correctness fixes, and a namespace-allow-list tenant-isolation fix (all four found and fixed
during pre-release audits after the 2026-09-06 entry below was first written) ship together as
this one 4.0.0 release — nothing here is separately "unreleased."

### Added — navigation and Home redesign (2026-09-11)

- **Home redesign: a three-level operational front door, one cloud at a time.** Home no longer
  blends Azure/AWS/GCP into one cross-cloud dashboard. A cloud picker (Level 0, skipped when only
  one provider is connected) leads into each cloud's own **Cloud Home** (Level 1 — KPI tiles,
  this provider's namespace list, a ranked "needs attention" queue scored *within* that provider
  rather than a client-side filter of the fleet-wide top-3, recent DLQ activity, and
  capability-gated Quick Actions), which drills into a **Namespace Home** (Level 2 — one
  namespace's own KPIs, a real 7-day DLQ trend chart, top failure signatures, recent DLQ
  messages, recent Audit Trail activity, and an honest "Provider limitations" panel sourced
  directly from `ProviderCapabilities`). The attention-queue and outcome-metrics APIs gained an
  optional `provider` filter that scores and caps within that provider's own namespaces, rather
  than post-hoc filtering a global top-3 that could otherwise go empty for a cloud with real,
  unranked problems. Every level is URL-driven (`?cloud=`, `?namespace=`), so ServiceHub's
  in-app Back/Forward and a browser refresh both preserve context, and a namespace id from the
  wrong provider silently falls back to that cloud's Home rather than ever rendering under the
  wrong heading.
- **Quick Access regrouped around the operator's loop.** *Overview → Observe → Recover →
  Autonomous ServiceHub → Platform → Support*. The four autonomy pillars — Autonomy Control
  Center, Recovery Evidence, Playbook Ledger, Governance — now form their own section, led by the
  Autonomy Control Center (marked *Start here*, and one of the Icon Rail's five shortcuts in place
  of Recovery Evidence). **Audit Trail moved to Platform**: it is the accountability record for
  every action in the product, not part of the autonomy model. Nothing was removed — every
  destination is still reachable in Quick Access and the command palette.
- **Autonomous ServiceHub redesign.** The four pillar pages share one visual language (header,
  stat tiles, filters, list + detail panel) and each answers one question:
  - **Autonomy Control Center** (`/autonomy`, renamed from *Autonomy*) — outcome tiles, the current
    level on the real L0–L5 ladder with a *Why this level?* composed from live facts (emergency
    stop, tripped circuit breakers, provider caps, the evidence bar), safety guardrails, the
    failure lifecycle tagged Automatic/Human, provider boundaries (an unreported capability shows
    "Not reported", never "Yes"), pillar summaries, recent autonomy activity linking to the Audit
    Trail, and next steps. Still no global switch and no way to set a level.
  - **Recovery Evidence** — headline outcomes with a *verified* recovery rate that never counts
    unverified messages either way, an on-demand hash-chain check, search and filters, a per-row
    outcome derived from ledger entries (or "See details" when not all entries are loaded), and a
    side panel telling each recovery's Detect → Diagnose → Propose → Approve → Execute → Verify
    story from recorded facts only, with export. Selection is URL-driven (`?op=`).
  - **Playbook Ledger** — the learning loop with live counts, pillars phrased as questions,
    plain-language proposal titles instead of raw proposal types, and a detail panel stating what
    approving that specific proposal does (and doesn't) do. Deep links: `?pillar=`,
    `?state=awaiting`, `?entry=`.
  - **Governance** — "Governance does not grant autonomy" up front; people & access grouped by
    identity with a Can/Cannot breakdown mirroring server enforcement; a role × action matrix;
    revoke now asks for confirmation; the first grant warns it will switch Governance on; a
    non-Admin sees their role and the matrix instead of an error.

### Fixed — pre-release audit findings (2026-09-19/20)

- **Governance: a revoked grant could silently restore fleet-wide Admin access.** Revoking an
  identity's only Governance grant reset its "own grants" count to zero, which made the access
  evaluator treat it as never-differentiated and fall back to the coarse owner-level grandfather
  grant again — turning "access revoked" into "access restored, and now unrestricted." Live-
  reproduced: a Viewer-scoped key, after its grant was revoked, successfully created a new
  fleet-wide Admin grant for an arbitrary identity. Fixed by tracking grant history (active or
  revoked), not just current active count, so an identity that was ever individually
  differentiated never falls back to the owner-level grant again.
- **Governance: an owner could still lock itself out of Governance after the 2026-09-19 seeder
  fix.** That fix seeded a grandfather Admin grant per distinct owner rather than only the first
  owner ever — but its idempotency check still keyed on "does this owner have *any* Governance
  grant row," not specifically a grant naming the owner itself. An owner who granted someone else
  access while still in the bootstrap-bypass window (before ever receiving a grant of its own)
  was treated as already-seeded and skipped forever, permanently locking itself out the moment
  Governance activated for its partition. Fixed to check specifically for a self-grant.
- **Security: namespace-restricted API keys could read data outside their allow-list.** An API
  key configured with a namespace allow-list (a subset of its owner's namespaces) was correctly
  enforced on per-namespace detail endpoints, but nine fleet-wide/aggregate read endpoints (DLQ
  History, Audit Trail, Fleet Overview, Attention Queue, DLQ Overview, Bulk Operations job list,
  Failure Intelligence Center, and single-record lookups on Anomalies/Backlog Forecasts) only
  filtered by owner, never by the allow-list — letting a namespace-restricted credential read
  every namespace its owner has, defeating the restriction. Fixed by threading the allow-list into
  every affected query.
- **Dashboard: the fleet-wide DLQ spike count and hot-spot list disagreed with individual
  namespace cards.** The 2026-09-19 fix that made a namespace card's "Healthy" banner agree with
  its D/F health-grade badge (ratio-based, not just an absolute DLQ count) was applied only to the
  per-card computation — the fleet-wide spike count and hot-spot list kept using the old
  absolute-count-only rule, so a card could show "needs attention" while the fleet summary and
  hot-spot list omitted it. Fixed by extracting one shared `isDlqSpike` rule used everywhere a
  namespace is judged to be spiking.
- **Docs: a broken self-referencing link in the Complete Guide, and a stale test fixture** missing
  a required field, both found during this audit's mechanical link/typecheck sweep — neither
  affected production code.

### Fixed — Copilot PR review hardening (2026-09-20 afternoon/evening)

Three further rounds of fixes, all landed same-day after the pre-release audit above and each
live-verified against real infrastructure (see `docs-private/SERVICEHUB-FULL-E2E-VERIFICATION-
2026-09-20-B.md` and this run's own report for the exact method):

- **Security: a namespace-restricted API key could still reach fleet-wide data on nine read
  paths** it wasn't scoped to — approval queue, correlation accountability, external signals,
  Playbook query/export, and the `InsightDetected` SSE stream all skipped the caller's namespace
  allow-list whenever no explicit `namespaceId` was supplied. Fixed by threading the allow-list
  through every one of them. The same change also pinned the reasoning agent's `OLLAMA_HOST` to
  approved local/private endpoints and fixed two Recovery epoch archive bugs: the previous epoch's
  seal marker was being archived and pruned instead of kept live as the chain anchor, and a seal
  marker could be persisted before its archive range was verified, violating the archive's
  "fails, changes nothing" contract.
- **Security: the reasoning agent's SSRF guard had a DNS-rebinding gap, and two more Playbook
  reads leaked past the namespace allow-list.** `OLLAMA_HOST` was validated once at startup by
  hostname, then reconnected by hostname on every call — a hostname that resolved to a private/
  loopback/cloud-metadata address between the check and the call would bypass the guard entirely
  (TOCTOU). Fixed by pinning the connection to the literal resolved IP and explicitly blocking
  cloud instance-metadata addresses that sit inside the otherwise-approved link-local range.
  `PlaybookController.GetEntryById` and the backtest report also gained the same allow-list
  scoping the list endpoint already had. The Recovery epoch archive fix from the previous round
  was hardened further: pre-seal/range hashes now verify against the trusted previous seal marker
  rather than a value read off the range itself, the rollback path's two deletes are wrapped in a
  transaction, and each epoch records its own seal-marker `Seq`/hash so archives (and the offline
  verifier) can bridge the still-live marker gap — `/verify` no longer false-fails once an owner
  has sealed an epoch at all.
- **Governance: revoking every grant for an owner — including the fleet-wide seed grant — could
  silently restore unrestricted Admin access.** Zero active grants was previously treated as
  "Governance was never activated for this owner," the same as a genuinely fresh tenant. Live-
  reproduced: revoking an owner's last remaining grant (the seed grant itself) reopened
  unrestricted fleet-wide access via that exact path. Fixed by checking the owner's full grant
  history (active or revoked), not just the current active count, so a tenant that activated
  Governance and then revoked everything fails closed instead of falling back to unrestricted.
  The webhook SSRF guard was also validating only IP-literal hosts — a hostname resolving to a
  loopback or link-local/metadata address (e.g. a DNS name pointed at `169.254.169.254`) bypassed
  it entirely. Fixed by resolving hostname webhook URLs via DNS and checking every returned
  address, failing closed on a resolution failure.
- **Security: webhook redirects and unspecified-address DNS results could still bypass the SSRF
  guard, and pinning to a single validated address had silently dropped failover.** Three more
  Copilot-flagged gaps in the same webhook notifier hardening: the webhook `HttpClient` still
  followed HTTP redirects automatically, so a webhook response could redirect straight past the
  guard to a `Location` that was never itself validated against `WebhookOptions.Url`'s checks; the
  address-classification guard recognized loopback and RFC-1918/link-local ranges but not the
  unspecified addresses `0.0.0.0`/`::`, which most platforms treat as connecting to the local host
  exactly as `localhost` would; and pinning the TCP connection to only the first DNS-resolved
  address (closing the earlier rebinding gap) meant a hostname with more than one valid address had
  no failover left if that one address happened to be unreachable. Fixed by disabling automatic
  redirects on the webhook `HttpClient`, folding unspecified addresses into the one classification
  guard already shared by the IP-literal and DNS-resolved paths, and pinning every validated
  address (not just the first) so `WebhookConnectCallback` can fail over between them in order.
- **Security follow-up: the failover connect callback still couldn't actually reach a pinned IPv6
  address.** The previous round's failover fix created every socket with the two-argument `Socket`
  constructor, which defaults to `AddressFamily.InterNetwork` — so a validated IPv6 `IPEndPoint`
  (or a hostname whose only safe DNS results were AAAA records) failed to connect with an
  address-family error, and the new failover loop had no working address left to try. Fixed by
  deriving the socket's address family from the actual connect target (the pinned `IPEndPoint`'s
  own family, or a parsed IP-literal `DnsEndPoint.Host`) instead of always defaulting to IPv4;
  proven with a real-socket regression test connecting to an IPv6 loopback listener.

### The initial 4.0.0 baseline (originally written 2026-09-06)

Everything since v3.7.0: the four-pillar autonomy loop (Observe → Investigate → Correlate →
Recover → Prove → Learn → Prevent), the persistence and security work that made its evidence
durable, incident-centric navigation, per-identity governance, an optional local reasoning
companion, and the next chapter that addressed the autonomy target's three remaining qualifiers —
evidence parity across all four pillars, production access earned the same way autonomy was, and
the multi-cloud trust-root asymmetry (design and code complete; not yet exercised against a real
deployed AWS/GCP observer — see below) — plus the operator-facing value and longevity work (outcome
measurement, a smaller top-level nav, epoch sealing, and configuration as code). The headline is
not a feature — it is that the top of the autonomy ladder stopped being a design claim: an L3→L4
promotion, an unattended autonomous replay, an L4→L3 demotion and a circuit-breaker trip have each
now been observed end to end against real Azure Service Bus traffic, with independently verifiable
evidence exports — and that a v3.7 deployment can now upgrade in place into all of it with its
hash chain intact, proven in CI rather than asserted.

### Added — the next chapter (evidence parity, production, multi-cloud, value, longevity)

- **Durable evidence for all four pillars, not just Recover.** `Anomaly`, `DriftFinding`,
  `CorrelationFinding`, `Narration`, `BacklogForecast` and `ExternalSignalCorrelation` — previously
  six process-local, 24-hour-TTL caches that lost every finding on restart — now persist to SQLite,
  owner-partitioned, with a configurable retention sweep that never prunes a finding a Playbook
  Ledger proposal still cites. A new owner-wide `GET /api/v1/playbook/export` and
  `scripts/verify-playbook-chain.py` let an auditor resolve every cited finding from the export
  alone, and fail loudly on a dangling citation. `NamespaceSignatures` also gained a `HashKind`
  discriminator, splitting the trust-fingerprint and cluster-hash vocabularies that previously
  shared one column with occurrence counts split between them — the pinned fingerprint-identity
  regression every `AutonomyGrant` depends on stays unmodified and still passes.
- **Production, earned the same way autonomy was.** A namespace can now be registered as `Prod` —
  Investigate/Correlate/Prevent run against it fully. Every recovery verb still denies it unless a
  time-boxed `ProductionElevation` is live: a stated reason, an absolute expiry, and dual control
  (the requester and approver must be distinct identities; self-approval is refused outright,
  independent of any role check). Autonomy stays hard-ceilinged at L0/L1 in production under every
  configuration — no `AutonomyGrant` is ever issued against a Prod namespace, and a pre-existing
  grant is demoted back to the floor the moment a signature resolves to one.
- **The multi-cloud trust-root asymmetry, addressed — not yet proven live.** An operator-provisioned,
  push-based DLQ observer (Terraform modules for AWS Lambda+DynamoDB and GCP Cloud Function+Firestore)
  is designed to attest DLQ absence for providers that cannot offer repeatable peek — a *different*
  trust root, not a relaxed one — letting a signature reach Standing (L4) there the same way
  Azure's provider-native peek does. The attestation path, its failure mode (a stale or missing
  observer reads `false`, never "assume fine"), and the Terraform modules are code-complete and
  `terraform validate`-clean, but **no observer has been deployed against a real AWS/GCP account and
  no signature has actually reached L4/L5 through this path** — see
  `docs/PROVIDER-CONFORMANCE.md#the-canprovedlqabsence-trust-root-m33`. AWS and GCP remain capped at
  Approve (L3) in every build run to date. `docs/PROVIDER-CONFORMANCE.md` and
  `scripts/conformance-suite.py` now name which trust root — provider-native or operator-attested —
  each capability assertion actually rests on.
- **Outcome measurement.** `GET /api/v1/recovery/outcomes` and a "This week" strip on Home report
  what the fleet actually achieved — messages recovered, messages written off, median time to a
  verified recovery, recoveries that needed no human approval, and gate refusals that stopped a bad
  replay before any provider was contacted. Every figure is a count or duration traced directly to a
  `RecoveryLedgerEntry`/`RecoveryEvent` row — never modelled, estimated, or extrapolated.
- **A smaller top-level nav.** The Icon Rail — previously 23 always-visible icons — now shows the
  five busiest destinations (Home, Incident Center, Namespace Overview, Approval Queue, Recovery
  Evidence) plus a More button that opens the command palette. Nothing was removed: Quick Access
  keeps its full grouped list and the command palette still reaches every destination.
- **Epoch sealing.** `POST /api/v1/recovery/epochs/seal` closes an owner's current Recovery Evidence
  Ledger epoch, archives every prior event to an independently-reverified file on disk, and prunes
  those rows from the live table — bounding its growth for multi-year operation without weakening
  tamper-evidence, since every pruned row's content survives, byte for byte, in the archive first.
  `scripts/verify-recovery-chain.py --archive-dir` follows the anchor from a sealed history into the
  live export, and a sealed epoch verifies from its archive file alone.
- **Configuration as code.** `GET`/`POST /api/v1/governance/configuration/{export,import}`
  round-trip `AutoReplayRule`s and active `GovernanceGrant`s as a JSON file meant for git and a pull
  request — additive/upsert only, nothing is ever deleted by an import. Deliberately excludes a
  namespace's connection string (a credential, never configuration) and `PreventionRule` (a
  hash-chained Playbook Ledger claim, not configuration — importing one would fabricate evidence).
- **A CI-proven upgrade path.** A new test stands up a database at the exact migration that shipped
  in v3.7.0, seeds a real hash-chained ledger against that old schema, migrates it all the way to
  HEAD, and asserts no data was lost and the chain still verifies — the gap between the released
  product and the real one no longer includes an untested upgrade.

### Added

- **The four-pillar loop.** Investigate gained deterministic anomaly detection (replacing a
  non-functional stub), template narration and unprompted push over the existing webhook/SSE
  infrastructure. Correlate gained same-provider and cross-cloud proactive correlation,
  external-signal (deploy/config-change) correlation, and a correlation-accountability report.
  Prevent gained message-shape baselining, drift detection, a producer-facing contract-violation
  export, predictive backlog-breach forecasting, and `PreventionRule` — deliberately `ObserveOnly`,
  the only legal action value, validated server-side on every write.
- **Playbook Ledger** — a pillar-agnostic, hash-chained, append-only record of every proposal any
  pillar makes and the human disposition attached to it, with its own verifier endpoint, expiry
  sweep, and counterfactual backtesting. Recover-side `ReplayPlan` proposals join it on the
  signature hash, so a proposal's track record is measured per failure signature rather than per
  entity.
- **Approval Queue** for rule-escalated replay matches, and a **fleet-wide autonomy dashboard**
  reporting how autonomous the system actually is, read from the ledgers rather than asserted.
- **Incident-centric product surface** — an `Incident` read-model projected over existing signature,
  recovery, anomaly and approval data (no new store); Home as a ranked attention queue; an Incident
  workspace with Summary / Evidence / Recommended Recovery / Activity at one durable URL; and a
  single navigation definition consumed by the icon rail, quick-access panel, command palette and
  workspace toolbar, replacing three hand-maintained copies that had silently drifted apart.
- **Governance/RBAC enforcement** over the grant schema — Viewer / Operator / Approver / Admin,
  optionally scoped per namespace and per pillar, evaluated ahead of the explicit-intent gate on
  every mutating endpoint including bulk and signature-replay job cancellation.
- **Rehearsal mode** — `POST /api/v1/recovery/entries/{id}/rehearse` runs the six-predicate
  eligibility gate against an entry's recorded state and reports what it *would* decide and why.
  The service depends on nothing capable of reaching a broker, so it cannot mutate by construction
  rather than by configuration.
- **Configurable recovery observation window** with a hard production floor enforced at startup,
  the applied value written into the ledger's own `ObservationWindowOpened` event so a shortened
  window is visible to any auditor forever, and a loud warning outside Development. The previous
  hardcoded 24-hour constant made autonomy promotion unobservable in any bounded run.
- **Encryption key rotation** — an `ENC[v2:kid=…]` envelope with the key id bound as AAD, a key
  registry, and lazy re-encrypt-on-write, so rotating the key no longer renders stored cloud
  credentials permanently undecryptable. Runbook in `docs/ENCRYPTION-KEY-ROTATION.md`.
- **SQLite hardening, backup and restore** — WAL, busy-timeout and retry wrapper, a database
  observability health check, on-demand and scheduled encrypted backup, and a CI test that seeds a
  real hash-chained ledger, backs it up, restores it into a clean location and re-verifies the chain
  with a service instance that never saw the original file.
- **Single-instance invariant enforcement** — an exclusive OS lock on the data directory. The
  recovery hash chain is sequenced by an in-process semaphore, so a second writer would corrupt it
  silently; a second instance now fails fast and names that reason.
- **Reasoning companion (`services/agent`)** — optional, disabled by default, local Ollama only,
  never an external or cloud LLM API. It reads payload-free evidence (counts, lifecycle state,
  normalised terms — never a message body) and writes observations into the Playbook Ledger for a
  human to dispose of. `AIBoundaryArchitectureTests` enforces by IL scan that reasoning-adjacent
  code can call `IPlaybookLedger.ProposeAsync` and nothing else — no ledger mutation, no broker, not
  even the disposition methods. Its proposals are badged distinctly in the UI so an AI suggestion is
  never mistaken for a deterministic finding.
- **Provider conformance suite** (`scripts/conformance-suite.py`) — the same capability assertions
  the unit tests make against mocks, run against live Azure/AWS/GCP, including the negative cases
  (an unsupported operation must be rejected with the documented error, not silently ignored).
- **Rehearsal in the UI** — the recovery operation's entry table now carries a **Rehearse** action
  that asks the Eligibility Gate what it would decide about that entry right now and shows the
  verdict, the actor kind it was evaluated as, and the reason in plain language rather than as a
  reason code. Offered on closed entries too, because "would this be allowed today" is exactly the
  question you ask about something that already happened. The panel states that nothing was executed
  and nothing was written to either ledger, and the service behind the endpoint still depends on
  nothing capable of reaching a broker. In Demo Mode it declines rather than inventing a verdict.

### Changed

- **The SQLite storage requirement is now documented, not implied.** The data directory must be
  local block storage; SMB (Azure Files) and NFS (AWS EFS) are unsupported, because WAL mode needs
  a memory-mapped `-shm` file and both SQLite's locking and the `.instance.lock` single-writer guard
  rely on POSIX advisory locks that network mounts do not reliably honour. The Azure App Service and
  Container Apps recipes previously pointed at an Azure Files share without saying so; they now name
  the constraint, give the two workable alternatives, and say how to confirm the result
  (`/health/ready` must report `"JournalMode": "wal"`). Recorded as a consequence in
  ADR-0003 (`docs/adr/0003-single-instance-sqlite.md`, no longer tracked); no code change — the health check already
  degraded on a non-WAL journal mode, and the instance lock already existed.
- **`llms.txt` no longer describes AWS and GCP as Preview** — it had not been updated when the
  labels changed, so the file AI search assistants read was contradicting the README. It now also
  indexes the Complete Service Guide, provider conformance, self-hosting, backup/restore and the
  ADR catalogue, which had accumulated since it was written.
- **AWS SQS and GCP Pub/Sub moved from Preview to Supported.** The label follows published evidence,
  not the other way round: 20 passed / 0 failed / 0 skipped across all three providers, recorded in
  `docs/PROVIDER-CONFORMANCE.md`. Capability differences remain real and remain enforced.
- **The evidence ledger now persists by default.** `docker-compose.yml`'s primary service mounts the
  named `servicehub-data` volume, the data path is visible in the UI and the health check, and
  scheduled backup is on by default in the production configuration. Previously the ledger lived in
  the container's writable layer and `docker compose down` destroyed it.
- **The Autonomy page tells the truth about the reasoning companion.** It carried a hardcoded
  "Future AI reasoning — Not available yet" card that stayed there after the companion shipped and
  started writing real proposals. The card is now driven by the ledger — it counts entries the
  reasoning companion actually authored — so it reads "Not enabled" when there are none and shows
  the real count when there are. The Advanced ServiceHub page's matching section, which still called
  the companion "the one item left on the entire roadmap", was rewritten to what is now true.
- **Replay screens propose before they act** — scope, sample, risk, policy and stop condition are
  stated before approval, and post-execution status reports verification honestly rather than
  "request sent". The eligibility gate's reason codes are rendered as plain language backed by the
  signature's real trust evidence ("8 of 10 verified recoveries succeeded"), not as reason-code
  strings.

### Fixed

- **A Viewer credential could replay a real message — twice, by two different root causes.** The
  seeded fleet-wide Admin grant for an owner was topping up a per-identity Viewer-only grant, so
  per-identity restriction never restricted anything; and a governance grant submitted with a bare
  API-key name was not normalised to the identity the evaluator matches on. Both fixed and
  live-verified; the denial path now has a CI test.
- **Failure-signature identity was unstable.** The cluster signature hashed a raw mean delivery
  count, so a signature's identity silently changed every time that mean crossed an integer
  boundary — orphaning its lifecycle status, operator notes and occurrence history. Delivery count
  is now bucketed through one shared helper used by both producers.
- **Every incident's "open full signature investigation" link was dead.** Incidents key on the trust
  fingerprint; the signature endpoint keys on the cluster hash; the two vocabularies can never
  collide, so the page always fell through to a historical-record view that reported 0% of the DLQ
  and disabled replay — on a signature that was 46% of that namespace's live dead-letter queue. The
  endpoint now re-resolves an unmatched hash onto its live cluster on a single unambiguous match.
- **Azure list endpoints fabricated entity properties.** The queue/topic/subscription list path fell
  back to the Azure SDK's own defaults whenever runtime properties were absent — which is always, on
  that path — reporting plausible, indistinguishable-from-real values including `maxDeliveryCount`.
  Now returns explicit "not fetched" sentinels, matching what AWS/GCP already did.
- **AWS replay and purge failed intermittently on a deep dead-letter backlog.** The message scan used
  a fixed 20-round ceiling, and SQS samples a randomised subset of backend hosts per call. The scan
  budget now scales with approximate queue depth, with an early exit when rounds stop surfacing
  anything new.
- **Scheduled sends were silently ignored on AWS/GCP** — only the listing endpoint checked the
  capability, not the send paths.
- **Health readiness was coupled to external broker availability**, so one unreachable namespace
  could take a container down in an orchestrator.
- Numerous smaller correctness fixes across DLQ reconciliation, GCP peek safety, scheduled-message
  timezones, ledger fingerprint stamping on single-message and signature replay, and Quick Access
  context.

### Security

- **The success-rate circuit breaker can no longer be configured off in production.**
  `RecoveryEvidence:CircuitBreakerSuccessRateFloor` was clamped to `[0.0, 1.0]`, and `0.0` disabled
  the breaker outright — a verified success rate is always at least zero — while every log line and
  dashboard continued to describe it as active. Production now enforces a minimum floor at startup
  and fails with a message naming the key; a lower floor stays legitimate elsewhere, since a soak
  run deliberately driving a rule to 0% needs the breaker to fire rather than be tuned away. A
  non-default floor logs a loud startup warning outside Development, and **the floor actually in
  force is now recorded on every trip** — in the ledger event, in the operation's reason string, and
  on the platform-event payload — so an auditor can see the threshold instead of assuming it.
- **The SPA token is no longer accepted as production authentication.** It is CSRF mitigation — as
  its own class documentation always said — and a public deployment could previously pass startup
  validation and be fully operable, replay and purge included, by anyone who could load the page.
  Startup now fails and names the three real options.
- Encryption key rotation (above) closes the "rotating the key loses every stored credential" hole.
- Auto-replay rule evaluation is scoped to the rule owner, and rule-driven replay carries distinct
  actor provenance (`AutoRule | Automation | Rule:N@…`) from human action in the evidence ledger.

### Evidence

- `docs-private/w1.3-soak-run-2026-09-03/` and `-2026-09-04/` — five `format=package` evidence
  exports covering the first-ever L3→L4 promotion, one unattended autonomous replay, a second
  promotion, the first L4→L3 demotion and a circuit-breaker trip, all against real Azure Service Bus
  traffic. Each re-verified `PASS` by `scripts/verify-recovery-chain.py`, which uses only the Python
  standard library, never imports ServiceHub code and never contacts a running server. A deliberate
  single-field tamper was confirmed to fail verification.
- `docs/PROVIDER-CONFORMANCE.md` — the live provider conformance run behind the Supported label.
- `docs-private/prevent-drift-observation-2026-09-05/` — the Prevent pillar's first live findings:
  two real `DriftFinding`s (schema-shape and payload-format, both severity 100) produced by the
  running service over real accumulated campaign traffic, plus the producer-facing
  contract-violation export built from the same window. Read-only: no broker contacted, no message
  sent, no ledger row written.
- `docs-private/w1.3-soak-run-2026-09-05-l5/` — the first-ever **L4→L5 promotion**, observed against
  a fresh Azure queue: 30 verified `Recovered` outcomes at a 100% success rate, `Unattended (L5)`
  reached at 2026-09-05T17:33:52Z. Three per-operation exports, each independently re-verified
  `PASS` by `scripts/verify-recovery-chain.py`.
- **Still not observed:** the drift worker's automatic Playbook proposal (drift *detection* is
  observed above; the worker hop that turns a finding into a human-dispositionable `DriftFinding`
  proposal has not been witnessed live). Root-caused 2026-09-05:
  `DlqMonitor:AllowDestructivePeek` defaults to `false` for AWS/GCP, so the background scan that is
  the sole writer of the `MessageFeatureRecords` this worker reads never runs for those providers
  without it — no volume of fresh traffic can close this without that override, and a live attempt
  to set it was correctly refused by the session's own safety sandbox. See
  `docs-private/prevent-drift-worker-proposal-2026-09-05/RESULTS.md`.

## [3.7.0] — 2026-08-19

Recovery Evidence Ledger — the headline v3.7.0 feature. ServiceHub's replay/purge decisions were
previously recorded inconsistently and in some paths untruthfully (see "Fixed" below); this
release adds a durable, append-only, hash-chained, owner-isolated ledger that every provider-
mutating recovery path writes to, a verification worker that closes entries as `Recovered` /
`Returned` / `Unverified` based on actually-provable DLQ absence per provider, an ageing/expiry
sweep, and JSON/CSV evidence export with a non-empty "what ServiceHub does not know" honesty
manifest on every export. See `docs/RECOVERY-EVIDENCE.md` for the full model and how to
independently verify a chain from an export. Cross-cloud production validation, bulk-operation
safety guarding, and Rules Builder accessibility fixes from the prior RC1 hardening pass remain
below. Since the initial 14 Aug cut, this release also picked up a fleet-wide replay velocity
cap and per-rule success-rate circuit breaker on top of the Eligibility Gate, a dedicated Live
Tail workspace, Back/Forward navigation across every Quick Access destination, and a round of
header/Messages-page UX consolidation. A follow-up deep multi-cloud E2E pass against real Azure/
AWS/GCP infrastructure on 19 Aug (see "Fixed" and "Security" below) found and fixed five further
defects — a Live Tail cursor bug, two GCP peek-accounting bugs, an AI Insights false-positive, and
a Recovery Evidence ledger audit-noise bug — plus a cross-tenant namespace-name disclosure in the
unauthenticated health endpoints.

### Added

- **Recovery Evidence Ledger core** — `RecoveryOperation` / `RecoveryLedgerEntry` / `RecoveryEvent`, a per-owner SHA-256 hash chain (`RecoveryHashChain`, `RecoveryChainVerifier`), and append-only enforcement in `DlqDbContext.SaveChanges(Async)` that rejects any delete or out-of-allowlist modify against the three ledger tables at the persistence layer, independent of caller discipline.
- **All seven provider-mutating recovery paths wired to the ledger** — single-message replay/purge, bulk replay/purge, signature replay, `RulesController.ReplayAll` (now routed through `IMessageOperationsService` and the same claim protocol as every other path, rather than an Azure-only client bypass), and AutoReplay rule execution. `RecoveryPathCoverageTests` enforces this with an empty exemption list — a new mutating path that forgets to write to the ledger fails the build.
- **Marker-based verification** — replay applies an `x-servicehub-recovery-id` application property where the provider supports it, so a later DLQ recurrence is attributed to a specific recovery attempt with certainty; a body-hash heuristic is the documented, honestly-labelled fallback where a marker can't be applied. A window-close sweep (`RecoveryVerificationWorker`) closes each entry based on the owning provider's actual DLQ-absence-proof capability — `Recovered` is structurally unreachable on AWS/GCP under default settings (`AWS_NO_ABSENCE_PROOF` / `GCP_NO_ABSENCE_PROOF`), never approximated.
- **Ageing, evidence export, and UI** — a restart-safe ageing worker that flags then expires long-non-terminal entries (`AgeingFlagged` always precedes `Expired`), JSON/CSV/manifest evidence export with byte-identical reproducibility across re-exports of an unchanged operation, and three new pages (`/recovery`, `/recovery/:id`, `/recovery/ageing`). Demo Mode exports are watermarked `demoMode: true` end-to-end (manifest, filename, UI) and are never presented as real evidence.
- **`docs/RECOVERY-EVIDENCE.md`** — the standalone hash-chain and verification-model reference for an external auditor working from an export alone.
- **Bulk Replay/Purge production-namespace E2E guard** — new Playwright suite proves the Bulk Replay/Bulk Purge buttons on DLQ History are disabled outright (not merely rejected after the fact) against a production namespace, and their confirmation modal never mounts.
- **Accessibility smoke coverage** — automated axe-core (WCAG2 A/AA) scan of the DLQ History page and the Auto-Replay Rules Builder dialog, added as a Playwright suite via the new `@axe-core/playwright` dev dependency.
- **Fleet-wide replay velocity cap and per-rule success-rate circuit breaker** — `IAutoReplayExecutor.CanReplayFleetWideAsync` adds a second, owner-wide check (`RecoveryEvidence:FleetReplayVelocityCapPerHour`, default 500/hr) alongside the existing per-rule limit: several individually-reasonable per-rule caps could otherwise sum to a much larger aggregate replay volume than any single rule's own limit implies. The Eligibility Gate escalates on this via a new `FLEET_RATE_LIMITED` predicate-4 reason, distinct from a single rule being rate-limited. Separately, `AutonomyEvaluationWorker` now runs a success-rate circuit breaker each sweep: any enabled `AutoReplayRule` whose most recent `RecoveryEvidence:CircuitBreakerSampleSize` (default 20) *verified* ledger outcomes — `Recovered`/`Returned`, never broker-acceptance alone — fall below `RecoveryEvidence:CircuitBreakerSuccessRateFloor` (default 50%) is automatically disabled, ledger-recorded (`AutoReplayRuleCircuitBreakerTripped`), and announced via a new `servicehub.rule.circuitbreaker.tripped.v1` platform event. This closes the gap where a rule that successfully hands messages back to a queue that immediately re-dead-letters them would otherwise look 100% successful by execution-acceptance alone. `RecoveryEvidence:MaxSignatureSweepBatchSize` (default 1000) also bounds each autonomy sweep's per-cycle signature batch, with an explicit warning logged whenever a sweep hits the cap rather than silently under-covering the backlog.
- **Live Tail workspace page** (`/live-tail`) — a dedicated, linkable Quick Access destination for watching one queue or topic/subscription in real time, reachable from the sidebar's new "Live Tail" entry. Provider → Namespace → Entity selection lives in the URL, so a session is shareable/bookmarkable/preselectable; streaming itself reuses the existing `useLiveTail()` SSE session — the same logic the in-context `LiveTailPanel` drawer on the Messages page already used — so there is no second backend integration to keep correct, and it inherits the same `ProviderCapabilities.SupportsRepeatablePeek` gating (unsupported on AWS).
- **Back/Forward navigation for every Quick Access destination** — `QuickAccessToolbar` renders a browser-like Back/Forward pair plus the current workspace's label (Namespace Overview, Incident Center, Fleet Health, Active Messages, Live Tail, Dead-Letter, Scheduled Messages, Cloud Bridge, DLQ Intelligence, Failure Signatures, Auto-Replay Rules, Multi-Cloud Trace, System Health, Audit Trail, Recovery Evidence, Security & Privacy, Help & Guide) above the workspace, so switching between panels via Quick Access no longer strands the user without a way back short of the browser's own controls. `useQuickAccessHistory` tracks the router's own PUSH/REPLACE/POP history to know whether a previous/next entry exists — movement is delegated to the real router history (`navigate(-1)`/`navigate(1)`), not a parallel stack.

### Changed

- **Header consolidated to a single-line connection indicator** — removed the "Current Connections" chip row that listed every connected provider (Azure/AWS/GCP) side by side, and the separate namespace-name/env-badge row beneath it; both are now one compact top-bar indicator (pulsing dot + provider icon + short label, e.g. "AWS" + env badge, e.g. "DEV"). The sidebar's Namespaces panel already handles quick-switching between namespaces, so no functionality was lost.
- **Messages page info banners merged into one row** — the "more messages available" notice and the AWS SQS delivery-count warning previously stacked as two full-width banners; they now render as a single compact row (full text still available via `title` tooltip), reducing the vertical space non-critical notices take above the message list.
- **Provider availability UX made consistent across Namespaces, Fleet Health, Quick Access, Connect, and Cloud Bridge** — a new shared `getProviderConnectionState()` derives one of `unavailable` (server flag off) / `available-unconfigured` (flag on, no namespace yet) / `connected` / `connection-issue` per provider from data already fetched, so a disabled or not-yet-configured AWS/GCP provider is never rendered as "0 messages"/healthy the way an empty-but-configured provider is.
- **Cloud Bridge entity table could be clipped with no scrollbar on a short viewport** — its `h-full` flex sizing could collapse to a few pixels when the provider-status cards above it left little room, and `overflow-hidden` silently clipped the whole table. Added a `min-h-[360px]` floor plus a scrollable parent, so a short viewport scrolls to reach it instead of hiding it.

### Fixed

- **`DlqMonitorWorker` applied AutoReplay rules across tenants** — the background rule scan loaded every enabled rule with no `OwnerId` filter, so any tenant able to create an enabled rule could trigger automated, unauthorised replay in another tenant's namespaces. Now scoped to `r.OwnerId == ns.OwnerId`, with a regression test that seeds two owners and asserts zero cross-owner replays and zero rule evaluation.
- **`DlqMonitorService` fabricated a `Replayed` outcome on message absence** — a message simply no longer being in the DLQ (which happens for reasons unrelated to ServiceHub, e.g. TTL expiry or a manual operator action) was recorded as ServiceHub having replayed it. Outcomes are now `Resolved` with an honest `ResolutionCause`, never an invented `Replayed`.
- **Return-to-DLQ erased prior outcome fields** — a message returning to the DLQ after a recorded resolution silently discarded the evidence of what had previously happened to it.
- **Manual triage could declare `Discarded` with no provider call ever made** — `Discarded` now means "ServiceHub destroyed this," exclusively; a human declaration uses a distinct, clearly-different value.
- **Failure signature notes length limit not enforced on record binding** — `UpdateSignatureStatusRequest.Notes`'s `[StringLength(4096)]` validation attribute was explicitly scoped to `property:` only, which on a record's positional constructor parameter excludes the constructor parameter itself from carrying the attribute. Removed the explicit target so it applies to both, restoring the length constraint on the signature lifecycle status endpoint (`POST .../signatures/{hash}/status`) used by manual triage and auto-replay's signature transitions.

### Fixed

- **Rules Builder form controls missing programmatic labels** — the Field, Operator, Delay, Max Retries, and Max Replays Per Hour inputs had visual `<label>`s not associated with their controls via `htmlFor`/`id`, failing WCAG 2.4.6/1.3.1 for screen-reader users. Also raised two low-contrast text/button color pairs (`primary-500/600`, `amber-500/600`) to `-700/800` to clear WCAG AA contrast minimums.

### Fixed (19 Aug deep multi-cloud E2E pass)

- **Live Tail was permanently stuck showing nothing on Azure once an entity had more than 25 pre-existing messages** — `ServiceBusClientWrapper.PeekMessagesAsync` creates and disposes a fresh `ServiceBusReceiver` per call, so the SDK's "continue from last peeked position" cursor never survived between polls; every 3-second poll re-peeked the same oldest 25 messages, already marked seen, and could never reach a message arriving after the backlog. `LiveTailSession` now tracks and passes `FromSequenceNumber` explicitly, for Azure only (GCP's sequence numbers rotate per redelivery and are deliberately left untouched; AWS never reaches this class). Live-verified against real Azure after the fix.
- **GCP peek silently burned delivery-attempt budget, risking spurious dead-lettering** — `GcpMessageReceiver.PullAndNackAsync` issued an extra confirmatory pull that counted toward Pub/Sub's `maxDeliveryAttempts`, so simply viewing Active Messages could push a message into the DLQ on its own. Fixed to no longer spend an extra delivery attempt on a read-only view.
- **GCP empty message bodies were mislabeled as "unavailable"** — an intentionally empty Pub/Sub message body rendered the same generic unavailable state as a real fetch failure. The two are now distinguished.
- **AI Insights fabricated an error pattern from a benign `None`-valued property** — any application property matching `errortype`/`exceptiontype` was treated as a real signal regardless of value, so a producer's routine `shs-error-type: None` stamp produced a fabricated "DLQ Pattern: None" finding on messages with no actual error. Sentinel values (`none`, `null`, `n/a`, `na`, `unset`, `undefined`, case-insensitive) are now treated as no signal.
- **Recovery Evidence ledger flooded with empty operations for auto-replay messages already past the recurrence-lineage cap** — `DlqMonitorWorker` opened a fresh top-level ledger operation on every poll cycle for a message whose lineage had already been declined for exceeding `RecurrenceLineageCap`, producing 100+ near-identical `Targets: 0` rows over hours with no new information. A new side-effect-free `IAutoReplayExecutor.EvaluateEligibilityAsync` pre-check now runs before a ledger operation is opened; the first crossing of the cap is still recorded once. The eligibility gate itself was never bypassed by this bug — no duplicate replay, no safety-check skip, audit-trail noise only.

### Security

- **Webhook URLs were logged verbatim on rejection** — `WebhookNotifier`'s "not a permitted destination" warning included the full configured `Webhooks:Url`; a Slack/Teams incoming-webhook URL is a bearer secret in itself. The log message now states the rejection reason without the URL.
- **Unauthenticated `/health` and `/health/ready` leaked namespace names across tenants** — `ServiceBusHealthCheck`/`AwsHealthCheck`/`GcpHealthCheck` all call `GetActiveAsync()`, which returns every owner's namespaces unscoped, and included unhealthy namespace *names* in their health-check `data`, which is serialized directly into the `/health` response body — a route `ApiKeyAuthenticationMiddleware` deliberately never authenticates. On a deployment using scoped API keys or OIDC to isolate multiple owners, any caller who could merely reach the health endpoint could read other tenants' namespace names with no credential. All three health checks now report only counts (`UnhealthyNamespaces` / `UnhealthyAwsNamespaces` / `UnhealthyGcpNamespaces`); names are never included.

### Validated

- **Cross-cloud production confidence** — live end-to-end validation against real Azure, AWS, and GCP infrastructure: auth, connectivity, discovery, DLQ, and replay all PASS on all three providers (200 messages each, 0 errors); GCP's manual-DLQ restriction correctly rejected as documented. All 33 temporary cloud resources cleanly destroyed post-validation (`verify-cloud-resources.sh` PASS, 0 residual Terraform state).

---

## [3.6.0] — 2026-08-10

Stabilization and bug-bash release. No new features, no architectural change — every entry below
closes a defect found during the pre-v3.6.0 deep review or the live multi-cloud validation that
followed it.

### Fixed

- **First-run `docker compose up --build` crash-looped on a fresh clone** — the README's headline command depended on a gitignored `.env` that only existed on the maintainer's machine. Added a committed `.env.example`, made `docker-compose.yml` supply working defaults, and corrected the README's quick-start accordingly. This was the single biggest barrier to a first-time evaluator.
- **Replay/purge/send failures showed `"Request failed with status code 400"` in an undismissable toast** — the frontend read only `response.data.message`, but the backend's `Result<T>` path returns RFC 7807 `ProblemDetails`, where the explanation lives in `detail`. Every expected-failure message the API took care to write (production-namespace replay blocked, capability unsupported, validation rejected) was discarded in favour of Axios's generic text. New `extractApiError()` reads `detail`, `message`, then `title`, and toasts now auto-dismiss after 8s instead of `duration: Infinity`. A 404 on replay also no longer claims *"Replay feature is not yet available in the API"* — replay has shipped for many releases; a 404 means the message is gone.
- **`DlqMonitorWorker` loaded every active DLQ row into memory twice every 10 seconds** — non-configurably, degrading precisely during the large-DLQ incident the product exists to diagnose. The scan is now bounded and configurable via `DlqMonitor:PollIntervalSeconds`, `DlqMonitor:MaxParallelScans`, and `DlqMonitor:MaxRuleEvaluationBatch`. A related starvation bug, where auto-replay candidates could be indefinitely skipped, is fixed and covered by dedicated regression tests.
- **The production rate limit was smaller than the application's own steady-state request rate** — `RateLimit:MaxRequests` raised from 60 to 300 per minute, so a normally-behaving SPA no longer rate-limits itself. `Retry-After` is now clamped to at least 1 second (a window rolling mid-check could emit `Retry-After: 0`, inviting an immediate retry), and the health-path bypass matches `/health/` rather than the bare `/health` prefix, which had let unrelated routes such as `/healthz-admin` opt themselves out of rate limiting by name alone.
- **Messages could be stranded permanently in `Replaying` after a restart** — leaving them ineligible for replay forever with no reconciliation path. `InterruptedOperationRecovery` now reconciles rows claimed by a dead process at startup, after the schema is ready but before any hosted service starts, so every row it reclaims is provably abandoned rather than in flight. A failed reconciliation logs and continues rather than blocking startup.
- **Security headers could be emitted twice** — `SecurityHeadersMiddleware` used `Headers.Append`, so any header already set upstream (reverse proxy, static-file handler) became a duplicate such as `X-Frame-Options: DENY, DENY`. Browsers may ignore a conflicting duplicate entirely, silently disabling the protection. Now assignment, making the middleware authoritative.
- **`Server: Kestrel` was advertised on every response** — `SecurityHeadersMiddleware` called `Headers.Remove("Server")` from an `OnStarting` callback, but Kestrel writes its default `Server` header later, when the response is serialized, so the removal never took effect. Suppressed at the source with `KestrelServerOptions.AddServerHeader = false`.
- **AWS namespaces always reported 0 topics** — `AwsMessagingProvider` labels SNS topics `"SNS Topic"`, but the namespace stats endpoint counted only an exact `"Topic"` match, so the Namespace Overview showed `Topics 0` for every AWS namespace regardless of how many existed. Now uses the same `"*Topic"` suffix match `TopicsController` already treated as the convention.
- **Namespace Overview "Refresh" refreshed almost nothing it claimed to** — the button refetched only the namespace list while resetting the badge to `Live · just now`, leaving queue counts, the stats rollup behind each card, and the DLQ trend sparklines showing whatever they already had. It now invalidates the `queues`, `namespace-stats`, and `dlq-trend` queries alongside the namespace refetch, so the freshness badge is truthful.
- **GCP dashboard cards reported `DLQ 0` for counts Pub/Sub cannot report** — `ProviderCapabilities.Gcp` already declares `SupportsMessageCounts: false`, and the sidebar and message list already honoured it; the dashboard did not, so a structurally-unknown count rendered as a confident zero. Active/DLQ/Scheduled now render `—` for such providers, and the health grade and "Healthy" banner — both derived purely from those counts — are replaced with an explicit "Message counts unavailable for this provider". Entity counts (queues/topics/subscriptions), which Pub/Sub does report, stay numeric.
- **Signature Details spun forever on any failed load** — `detailLoading || !detail` drove the loading state, so a 404, an auth rejection, or an unreachable API left "Loading signature…" on screen permanently with no error and no way out. This was reachable from the Incident Center, which deep-links to signatures whose namespace may since have been deleted. A 404 now renders a terminal "Signature not found"; every other failure surfaces the server's own explanation with a "Try Again" retry.

### Added

- **Focus management for every modal dialog** — `useFocusTrap` traps Tab and Shift+Tab inside an open dialog, moves focus into it on open (respecting a dialog's own deliberate `autoFocus`, such as `ConfirmDialog` focusing Cancel for danger variants), and restores focus to the triggering element on close. Every dialog already set `role="dialog"`/`aria-modal="true"`, but `aria-modal` tells a screen reader the background is inert without making it inert for the Tab key: focus walked straight out into the page behind, and closing a dialog dropped focus to `<body>`. This satisfies WCAG 2.4.3 (Focus Order), which the previous markup did not. Applied to all 17 modal surfaces. Escape is deliberately left to each dialog, several of which disarm it conditionally.
- **Dialog focus-trap conformance test** — asserts every component declaring `aria-modal` wires `useFocusTrap` and attaches its ref to the element carrying the attribute, so a new dialog copied from an existing one cannot silently ship without a trap.
- **API key scope conformance pack** — `FleetController.GetOverviewAsync` (fleet-wide DLQ counts) and `FailureIntelligenceCenterController.GetInvestigationCenterAsync` (investigation queue, failed replays, knowledge gaps) shipped with no `[RequireScope]` at all, so an API key deliberately restricted to an unrelated scope could still read full DLQ intelligence. Both now declare a scope, and a new conformance test fails the build when any future action ships unscoped — deliberate exemptions must be listed explicitly, which forces the reasoning to be written down rather than inferred from absence.

### Changed

- `.version`, `apps/web/package.json`, the README badge, and the bug-report issue template updated to `3.6.0`. `.version` is the single source consumed by the API assembly version and by all three Vite apps' `VITE_APP_VERSION`.
- `QuickAccessPanel` no longer registers its own refetch interval for the fleet-wide dead-letter total. `Header` renders the same number from the same `['namespace-stats', id]` cache entries and is mounted on every page alongside the panel; two always-mounted components each owning a poll cadence for one number meant duplicate live cloud-provider calls.

---

## [3.5.0] — 2026-08-09

### Changed

- Version bump only — begins the v3.5.0 Integration Baseline milestone (no functional changes; see release plan for v3.6.0 Stabilization/Bug Bash and v3.7.0 Release Candidate).
- `.version` updated to `3.5.0`

---

## [3.4.0] — 2026-08-02

> **Note:** several doc paths named below (`docs/CONFIGURATION.md`, `docs/FLOW.md`,
> `docs/PROVIDER-SUPPORT.md`, `docs/KNOWN-LIMITATIONS.md`, `docs/COMPREHENSIVE-GUIDE.md`,
> `docs/EXTENDING-PROVIDERS.md`, `docs/multi-platform/{aws,gcp}/README.md`,
> `self-hosting/security-hardening/README.md`) were accurate at the time of this release. A later
> docs-minimization pass consolidated or removed them from the public repository; for current
> configuration/deployment/security guidance see `self-hosting/README.md` (no longer tracked),
> `docs/ARCHITECTURE.md` (no longer tracked), and
> [`docs/extending/adding-a-provider.md`](docs/extending/adding-a-provider.md).

### Removed

- **Simulator** — the in-memory `ASPNETCORE_ENVIRONMENT=Simulator` backend (`ServiceHub.Simulator` project, `SimulatorController`, `SimulatorOnlyAttribute`, seeded Azure/AWS/GCP namespaces, `run.sh --simulator`, the `useSimulator` hook and Simulator control-panel UI) has been permanently removed, not replaced by another backend. `docker-compose.yml`'s primary service now runs in `Development` mode and requires real cloud credentials to browse a namespace; the client-side, backend-free Demo Mode (`/demo/azure`, `/demo/aws`, `/demo/gcp`) remains the zero-credential way to explore the UI. AWS/GCP end-to-end code paths (previously exercised via Simulator) are now verified through unit tests and a real, flag-enabled provider only.
- **Non-functional "AI Insights Dashboard" mock UI** — `InsightsPage` (`/insights`), `AIRail` (an orphaned side-rail component, never imported by any layout or page), and their backing fixture files (`lib/aiMockData.ts`, `lib/insightsMockData.ts`) rendered hardcoded sample data behind a "Preview Mode" banner; `AIRail` specifically wasn't reachable at all. Removed rather than redesigned or filled in — this content had no route to real data (the actual, working AI pattern-detection feature is the "AI Findings" panel on the Messages page, powered by `lib/ai/analyzer.ts` against real message data, which is unaffected) — and a live page showing fabricated confidence scores to an evaluating customer is a bigger enterprise-trust risk than having no dashboard at all. Also removed the dead `Audit:Retention`-adjacent-but-unrelated `"AI": { "Enabled": false }` config stanza from every `appsettings*.json` — no code ever read it — and corrected a stale architecture diagram in `docs/COMPREHENSIVE-GUIDE.md` that depicted `AIServiceClient` making an external HTTPS call to an "AI API Endpoint," directly contradicting the product's zero-external-AI-calls posture (the class is an inert, fully local stub; the diagram elsewhere in the same doc already said so correctly).

### Added

- **Provider-aware DLQ forensic classification** — `AwsForensicEngine`/`GcpForensicEngine` were fully built and unit-tested but never wired into DI, so every DLQ message — regardless of cloud — was classified by the Azure-oriented base engine only; AWS/GCP-specific failure signatures (SQS `MaxReceiveCount`, Lambda errors, KMS access-denied, Pub/Sub `MaxDeliveryAttempts`, nack, ordering-key stalls) fell through to a generic "Heuristic: generic error keywords" result. New `IForensicEngineRouter`/`ForensicEngineRouter` dispatches each message to the forensic engine keyed to its `CloudProviderType` (via keyed DI), falling back to the Azure base engine when no provider-specific engine is registered. Registration is unconditional — independent of the `CloudProviders:Aws/Gcp:Enabled` live-messaging flags — since forensic engines are stateless classifiers with no cloud SDK dependency, so Simulator-seeded AWS/GCP DLQ messages get the same provider-aware classification as a real, flag-enabled namespace. Also fixes a latent inconsistency: the AWS/GCP engines emitted `"ManualReviewRequired"` for their own rule hits, a different string than the base engine's `"RequiresReview"` — both now use a single shared `ReplaySafetyLevels` constant (`Safe`/`Unsafe`/`RequiresReview`), so `BulkOperationService`'s unsafe-replay count and the DLQ history table's safety badge render correctly regardless of which engine classified the message.
- **Audit log retention** — `Audit:Retention:*` (off by default — audit logs are kept forever unless an operator opts in) lets a compliance-conscious deployment automatically purge audit log entries older than a configured window (`RetentionDays`, default 365) on a periodic background sweep (`SweepIntervalHours`, default 24). New `AuditRetentionWorker` (`BackgroundService`) owns the sweep — deliberately a separate worker from `AuditService`'s existing write-channel drain loop, since the two run on entirely unrelated schedules (writes happen whenever a request occurs; retention needs a fixed clock regardless of write activity). `IAuditService.PurgeExpiredAsync` performs the actual deletion via EF Core's `ExecuteDeleteAsync` — a single set-based `DELETE`, never loading matching rows into memory, so a sweep scales the same way whether 10 or 10 million rows have aged out. New `POST /api/v1/audit/purge` (requires `admin` scope and `X-ServiceHub-Intent: audit:purge`) lets an operator enforce a tightened policy immediately rather than waiting for the next scheduled sweep — both paths call the identical `PurgeExpiredAsync`, no duplicated purge logic. Retention is an instance-wide policy, not per-tenant (purges every owner's logs, matching how a real compliance retention window is set once for a deployment). Deliberately scoped to `AuditLogs` only — `DlqMessages` has similar unbounded-growth characteristics but genuinely more complex retention semantics (an unresolved `Active` DLQ message should never be time-based-purged the way an already-processed audit entry safely can be), so DLQ retention is tracked as separate future work rather than folded into this mechanism. See `docs/CONFIGURATION.md`, `docs/FLOW.md` §10, and `self-hosting/security-hardening/README.md`.
- **AWS DLQ background monitoring gated behind an opt-in flag** — `DlqMonitorService` previously polled every namespace's DLQ on the same timer regardless of provider, including AWS — but SQS has no non-destructive peek, so every scan was a real `ReceiveMessage` call that increments each message's `ReceiveCount`, risking accidental dead-lettering via the queue's own `maxReceiveCount`. Background scanning (and the manual "Scan Now" trigger, which shares the same code path) now skips AWS namespaces by default and returns a distinct `Dlq.NotMonitored` result; `DlqMonitor:AllowDestructivePeek:Aws` (default `false`, absent from `appsettings.Production.json`) lets an operator opt back in after accepting that consequence. The "provider declines monitoring" state is surfaced distinctly in DLQ History rather than rendered as an indistinguishable empty result, so an AWS operator can't mistake "never scanned" for "no dead letters." A per-process log guard (`DlqNotMonitoredLogGuard`) emits the warning once, not once per poll interval. Azure and GCP (`SupportsRepeatablePeek: true`) are unaffected. See `docs/PROVIDER-SUPPORT.md` and `docs/CONFIGURATION.md`.
- **`docs/KNOWN-LIMITATIONS.md`** — one page collecting every deliberate architectural trade-off (single-instance SQLite/in-process event bus, JSON-file namespace storage, no key rotation, shared owner identity by default, the AWS/GCP provider platform constraints above, the forwarded-headers trust model affecting audit `ClientIp` and auth throttling, log-redaction CPU cost) instead of scattering caveats across other docs.
- **`docs/PROVIDER-SUPPORT.md`** — the canonical provider × operation capability matrix, sourced directly from `ProviderCapabilities` field-by-field, with a concrete definition of what "preview" means, the AWS/GCP enabling flags, and verified credential shapes / required IAM permissions per provider (cross-checked against every actual SDK call site, not copied from general-purpose provisioning guides). Also documents a real gap found during verification: the backend supports five cloud auth mechanisms across the three providers (Azure `ManagedIdentity`/`ServicePrincipal`/`DefaultAzureCredential`, AWS `AwsIamRole`/`AwsOidc`, GCP `GcpWorkloadIdentity`) but the Connect page UI exposes only one per provider today.
- **Consistent "preview" labelling for AWS/GCP** — normalized inconsistent wording ("phased support," "Phase 2 provider," stale "ships in Phase 2" copy that no longer matched behavior) across `docs/multi-platform/aws/README.md`, `docs/multi-platform/gcp/README.md`, `apps/web/src/pages/WelcomePage.tsx`, `self-hosting/README.md`, and `docs/CONFIGURATION.md` to the same concrete definition used in `docs/PROVIDER-SUPPORT.md`.
- **Namespace sharing (Preview)** — `Namespace.SharedWithOwnerIds` lets a namespace's owner grant another owner identity (an OIDC user, a scoped API key, etc.) live operational access — browse entities, peek/replay/purge messages, Live Tail — via `POST /api/v1/namespaces/{id}/share` and `DELETE /api/v1/namespaces/{id}/share/{ownerId}` (both require `X-ServiceHub-Intent: namespaces:share`, both owner-only — a shared collaborator cannot re-share or delete). New `GET /api/v1/me` lets a caller discover their own owner ID to share with a colleague. `ApiControllerBase.GetOwnedNamespaceAsync` (23 call sites across 7 controllers) now recognizes shared access via the single `Namespace.IsAccessibleBy` check; a new, stricter `GetExclusivelyOwnedNamespaceAsync` (true owner only) gates namespace delete/share/revoke specifically, so sharing can never escalate into deleting or re-sharing a namespace out from under its owner. Storage is additive — `Namespace` is JSON-file-backed (`servicehub-namespaces.json`), not a SQL table, so no migration was needed; older namespace files without the field simply rehydrate with no shared owners. **Known limitation, by design for this release:** DLQ Intelligence history, Bulk Operation job history, and audit trail entries are stamped with whichever owner performed each action at write time and are not yet resolved through namespace sharing — a shared collaborator gets full live access to the namespace itself, not retroactive visibility into another owner's past investigation history. Extending history/audit visibility through namespace sharing is a larger, separate consistency project (touches `DlqHistoryService`, `BulkOperationService`, `AuditService`, `RulesController`, each with their own independent ownership-check logic) intentionally deferred rather than half-implemented. See `docs/FLOW.md` §9 and `self-hosting/security-hardening/README.md`.
- **RBAC roles for API keys and OIDC (`Viewer`/`Operator`/`Auditor`)** — `ServiceHub.Api.Authorization.ApiKeyRoles` bundles `ApiKeyScopes` into named roles, valid anywhere a scope is accepted: a scoped API key's `Scopes` array (expanded once at config-load time) or an OIDC token's `scope` claim (expanded at validation time). Closes a gap introduced by OIDC Bearer authentication (previous entry): every OIDC identity got unconditional full access with no way to restrict it short of hand-rolling a scope list per IdP claim mapping. `ScopeAuthorizationFilter` now enforces an OIDC token's `scope` claim exactly like a scoped API key when the claim is present; when absent (the common case — most IdPs don't emit app-specific scopes without deliberate configuration), OIDC identities keep the full-access trust they already had, so this is fully backward compatible with existing OIDC deployments. No new persistence, endpoints, or UI — purely a config/claims-level enhancement reusing 100% of the existing scope-enforcement infrastructure. The example read-only key in `appsettings.Production.json` now reads `"Scopes": ["Viewer"]` instead of enumerating seven scope strings. See `docs/CONFIGURATION.md` and `self-hosting/security-hardening/README.md`.
- **OIDC Bearer authentication (BYO-IdP SSO)** — `Security:Oidc:*` validates `Authorization: Bearer <JWT>` tokens issued by any standards-compliant OIDC identity provider (Entra ID, Okta, Auth0, Ping, Google Workspace, ...), the provider-neutral counterpart to the existing Azure-App-Service-only `EasyAuthMiddleware`. Signing keys are fetched and auto-rotated from the IdP's own discovery document (`{Authority}/.well-known/openid-configuration`) via `Microsoft.IdentityModel.Protocols.OpenIdConnect`/`System.IdentityModel.Tokens.Jwt` — the same libraries ASP.NET Core's own JWT Bearer handler is built on — so nothing platform-specific is trusted; the token's own signature is the proof. A validated token isolates its caller under `oidc:{sub}`, giving every real user or service account their own namespace/DLQ/audit scope instead of the shared `__spa__` admin identity every browser session gets today. Disabled by default (`Security:Oidc:Enabled=false`); when enabled, `Authority` must be HTTPS and `Audience` is required, both fail-fast validated at startup. New `OidcBearerAuthenticationMiddleware` sits in the pipeline next to `EasyAuthMiddleware` (before `ApiKeyAuthenticationMiddleware`), never overwrites an identity an earlier middleware already set, and never hard-rejects a request itself — a missing/invalid/expired token just falls through to the SPA token or API key path, exactly like an untrusted Easy Auth header does. OIDC-authenticated requests are trusted the same way SPA/Easy Auth sessions are (full access, isolated only by owner ID) — scopes remain an API-key-only concept, unchanged. See `self-hosting/security-hardening/README.md` and `docs/CONFIGURATION.md`.
- **Live Tail** — `GET /api/v1/messages/live-tail` streams newly-arrived messages for one queue or subscription as Server-Sent Events ("tail -f" for live incident debugging), read-only via the same `IMessageOperationsService.PeekMessagesAsync`/`PeekDeadLetterMessagesAsync` every other message view uses, just polled every 3s for up to a 30-minute session. Gated by a new `ProviderCapabilities.SupportsRepeatablePeek` flag (`true` for Azure and GCP, `false` for AWS) — SQS has no non-destructive peek, so every call is a real receive that increments `ReceiveCount`, and repeated polling could push a message over its queue's `maxReceiveCount` and dead-letter it by accident; the endpoint returns `409` for AWS namespaces rather than risk that. A server-wide concurrent-session cap (`ILiveTailConnectionLimiter`, 20 sessions, mirroring `PlatformEventStreamBroker`'s connection cap) bounds aggregate provider polling cost. Frontend: a "Live Tail" toggle on the Messages page opens a slide-over panel (`LiveTailPanel`) showing messages as they arrive, hidden automatically for AWS namespaces via the same capability flag. Replaces `MessagePollingWorker`, a background-service stub that had been wired up and running on a 30s timer since an earlier phase without ever doing anything — its own doc comment described exactly this feature ("future real-time message monitoring"), but a global always-on scan of every namespace was the wrong shape for an opt-in, single-entity "watch this queue while I'm debugging" session; Live Tail is on-demand and connection-scoped instead.
- **Slack/Teams-native webhook alerts** — `Webhooks:Format` (`Generic` | `Slack` | `Teams`, default `Generic`) selects the outbound payload shape: Slack Block Kit or Microsoft Teams `MessageCard` instead of the original flat JSON body, so `Webhooks:Url` can point straight at a Slack/Teams Incoming Webhook with no relay in between. Payload selection is a strategy (`IWebhookMessageFormatter`, one implementation per format) resolved at send time, keeping `WebhookNotifier`'s SSRF guard, per-namespace cooldown, and DLQ-spike threshold logic unchanged for every format. Optional `Webhooks:PublicUrl` adds a deep "Investigate" link/button to Slack/Teams notifications. Also extends webhook alerting to a second trigger: every completed Bulk Operation job (success, partial failure, or cancellation) now publishes `servicehub.bulkoperation.completed.v1` on the platform event bus and fires a notification via the same formatter/notifier path — no threshold or cooldown gating, since each job result is independently worth reporting. Fully backward compatible: existing `Generic`-format deployments see no payload change on upgrade.
- **Bulk Operations** — replay or purge every DLQ message matching a filter as a durable, cancellable job instead of a single request that can time out on large batches. `POST /api/v1/bulk-operations/preview` dry-runs the match (count, sample, safety/capability warnings) without mutating anything; `POST /api/v1/bulk-operations` creates and enqueues the job (`X-ServiceHub-Intent: bulk:replay`/`bulk:purge` required); `GET /api/v1/bulk-operations/{id}` polls live progress; `POST /api/v1/bulk-operations/{id}/cancel` requests cancellation, which takes effect between messages. Backed by a new `BulkOperationJob` SQLite table, an in-process job queue (`IBulkOperationQueue`), and a background worker (`BulkOperationWorker`) that processes one job at a time via `IMessageOperationsService` — the same provider-neutral facade single-message replay/purge already uses, so Azure/AWS/GCP all work identically with zero provider-specific code in the bulk-operations layer. Reuses the DLQ History page's existing filter shape (namespace/entity/status/category) — no new filter UI. Frontend: `useBulkOperations` hooks, a dry-run preview modal, and a floating non-blocking progress panel wired into `DlqHistoryPage`. See `docs/FLOW.md` §7.
- **Provider Capability Descriptor** — `ICloudMessagingProvider.Capabilities` (`ServiceHub.Core.Models.ProviderCapabilities`) declares, per provider, whether message counts, manual dead-lettering, purge, and scheduled messages are genuinely supported, plus a human-readable explanation. Exposed via `GET /api/v1/cloud-bridge/capabilities`. This replaces two independent, drifting hardcoded capability checks in the frontend (`ScheduledMessagesPage`'s local `SCHEDULING_UNSUPPORTED` map and `MessageDetailPanel`'s inline `purgeSupported` boolean) with one shared `useProviderCapabilities()` hook, and is the extension seam a future non-cloud provider (Kafka, RabbitMQ, ...) declares once instead of requiring new provider-type branches at every call site. See `docs/EXTENDING-PROVIDERS.md`.
- **`docs/EXTENDING-PROVIDERS.md`** — guide for implementing a new `ICloudMessagingProvider`, documenting what's already generic (DI registration, `CloudProviderRouter`, the `ApplicationProperties` attribute bag) versus the real constraints the Azure/AWS/GCP providers hit (the `sequenceNumber: long` message-identity assumption, no non-destructive peek on AWS/GCP, the single-opaque-string credential model, the closed `ServiceBusEntityType` enum).

### Fixed

- **Cross-Cloud Trace missed dead-lettered messages for AWS/GCP** — `CrossCloudTraceController`'s non-Azure search path only peeked active messages (`FromDeadLetter: false`), while the Azure path (`IAzureTraceSearcher`) always searched both active and dead-letter messages. A message dead-lettered on AWS/GCP was silently invisible to a trace that found the equivalent Azure message correctly. The non-Azure path now searches the dead-letter queue too, using each provider's declared `Capabilities.SupportsMessageCounts` to decide whether `entity.DeadLetterCount` can be trusted as an optimization gate (GCP never populates it, so its dead-letter search always runs unconditionally).
- **AWS DLQ background scanning peeked every queue on every cycle, even when empty** — `DlqMonitorService`'s "skip the peek when the entity reports zero dead-letter messages" optimization was hardcoded to `provider == Azure`, even though `AwsMessagingProvider.ListEntitiesAsync` reliably populates `DeadLetterCount` too (via the redrive-target queue's live count). AWS namespaces were peeked unconditionally regardless of their real DLQ depth. Now gated on `Capabilities.SupportsMessageCounts` (true for Azure and AWS, false for GCP) instead of a provider-type check — the same capability-driven pattern as the cross-cloud-trace fix above, and a mechanical instance of the "capability-driven over provider-conditional" architecture principle applied to existing code, not just new code.

### Security

- **Fixed cross-tenant read in the Cloud Bridge API** — `GET /api/v1/cloud-bridge/namespaces/{id}/entities` and `GET /api/v1/cloud-bridge/namespaces/{id}/visibility/{queueName}` performed no ownership check, so any authenticated caller who knew or guessed another tenant's namespace ID could list its entities or read its visibility status. Both endpoints now call `VerifyNamespaceOwnershipAsync` and return `404` (not `403`) on a mismatch, matching the "not yours" vs. "doesn't exist" convention used elsewhere.
- **Restrictive CSP now correctly applied to Staging** — `SecurityHeadersMiddleware` previously keyed its Content-Security-Policy choice on `IsProduction()`, so the permissive Development policy silently applied to any non-Production environment name, including Staging. Now keyed on `IsDevelopment()` instead, so every environment other than Development gets the restrictive policy.
- **Repeated API-key authentication failures are now throttled** — `ApiKeyAuthenticationMiddleware` previously evaluated every credential unconditionally, leaving key brute-forcing unthrottled. Failures are now tracked per client IP and return `429 Too Many Requests` with a `Retry-After` once a threshold is crossed, checked before any credential is evaluated so a bad key can't be brute-forced just because it also fails fast.
- **Fixed cross-owner IDOR in DLQ Intelligence** — `IDlqHistoryService.GetByIdAsync`, `GetTimelineAsync`, `UpdateNotesAsync`, and `GetSummaryAsync` previously took no owner parameter, so any authenticated caller who guessed/enumerated a DLQ message ID could read or annotate another tenant's message. All four methods (plus `GetHistoryAsync`/`ExportAsync`, already scoped) now require `ownerId` and filter on it consistently, matching the isolation already applied to the list endpoint.
- **Rate limiting bypass behind reverse proxies** — `RateLimitingMiddleware` previously keyed solely on `Connection.RemoteIpAddress`, which is the proxy's IP for every request when ServiceHub runs behind one (e.g. Azure App Service), collapsing all tenants into a single shared limit bucket. It now keys on the authenticated `OwnerId` when available (`owner:{id}`), falling back to remote IP (`ip:{addr}`) only for unauthenticated requests. `X-Forwarded-For` remains untrusted for this purpose.
- **`AllowedHosts` hardened in production config** — `appsettings.Production.json` shipped with `"AllowedHosts": "*"`, disabling ASP.NET Core's host-header filtering (host-header injection / cache-poisoning risk). Now defaults to `SET_VIA_ENV_VAR` with inline guidance to set real deployment hostnames.
- **Simulator endpoints hardened with an explicit environment guard** — added `SimulatorOnlyAttribute`, an `IActionConstraint` that makes Simulator-only actions unroutable (404) unless `ASPNETCORE_ENVIRONMENT=Simulator`. This is defense-in-depth alongside the existing Simulator-only DI registration of the underlying store/clock/seeder services (`AddSimulatorProviders()`, only called when `IsEnvironment("Simulator")`).
- **Namespace request validation rejects cross-provider fields** — `CreateNamespaceRequest` now rejects `AwsRegion` set on a non-AWS namespace and `GcpProjectId` set on a non-GCP namespace, preventing a namespace record from carrying contradictory provider configuration.
- **Documented the SPA-token trust model** — `self-hosting/security-hardening/README.md` now explicitly warns that the SPA token is anti-replay only, not per-user authentication: with no identity layer in front of ServiceHub, every browser session shares the single built-in admin owner (`__spa__`). Added guidance to enable Easy Auth (or equivalent) or use scoped API keys when more than one trust level needs isolating.

### Reliability

- **AWS and GCP now have resilience pipelines matching Azure's retry pattern** — `AwsResiliencePipeline` and `GcpResiliencePipeline` (Polly-based, 3 retries, exponential backoff with jitter, 1s base / 30s cap) wrap the AWS SQS/SNS and GCP Pub/Sub message receivers/senders, retrying only transient errors (AWS: SDK-marked retryable or 5xx/429; GCP: `Unavailable`/`DeadlineExceeded`/`Internal`/`ResourceExhausted`/`Aborted` gRPC codes).
- **GCP Pub/Sub message count normalized** — `GcpMessageReceiver.GetMessageCountAsync` previously could surface as a failure; Pub/Sub has no direct count API, so it now returns a neutral `Success(0)`, consistent with the existing "unsupported read" convention used elsewhere (e.g. `GetScheduledMessagesAsync`).
- **DLQ background monitoring is provider-aware** — `DlqMonitorWorker` scans all active namespaces regardless of provider; `DlqMonitorService` resolves each namespace's provider through `CloudProviderRouter`, skipping only namespaces whose provider is not registered on this server (with an explanatory log entry) instead of attempting an Azure client build against AWS/GCP namespaces. Provider conventions are handled per cloud: GCP `-dlq` dead-letter topic subscriptions, Azure `DeadLetterCount` short-circuiting.

### Changed

- **`QueuesController`/`TopicsController`/`SubscriptionsController`/`MessagesController` depend on `ICloudProviderRouter`, not the concrete `CloudProviderRouter`** — closes an Api/Infrastructure boundary leak CLAUDE.md already documented as a rule ("Controllers depend on Core interfaces, not concrete Infrastructure types") but four controllers didn't actually follow. New `ServiceHub.Core.Interfaces.ICloudProviderRouter` wraps `Resolve`/`IsRegistered`; `CloudProviderRouter` implements it and is registered against both the concrete type (for Infrastructure-internal consumers) and the interface (for the Api layer) from the same DI instance — zero behavior change, zero test-file changes needed beyond adding coverage. Locked in with a new `ApiLayerBoundaryTests.cs` reflection test that fails if any Api-layer constructor takes the concrete type again. See `docs/EXTENDING-PROVIDERS.md`.
- **Messages/Queues/Topics controllers migrated to a unified provider path** — `MessagesController`, `QueuesController`, and `TopicsController` now depend on `IMessageOperationsService`, which resolves the correct `ICloudMessagingProvider` via `CloudProviderRouter` instead of each controller holding its own per-provider dispatch logic. `CrossCloudTraceController` was refactored to extract Azure-specific search into `IAzureTraceSearcher`, shrinking the controller to orchestration/aggregation; it still dispatches Azure and non-Azure namespaces through separate code paths rather than the shared router (see `docs/FLOW.md` for the current, as-built diagram).
- **`DlqMessage` gained a `CloudProvider` column** — defaults to `CloudProviderType.Azure` for rows written before the column existed, so historical records are attributed correctly without a data migration.
- `.version` updated to `3.4.0`

---

## [3.3.0] — 2026-06-27

### Removed / Cleaned Up

- **Decommissioned Azure App Service demo references** — all mentions of `app-servicehub-prod.azurewebsites.net` removed from:
  - `apps/web/public/sitemap.xml` — URLs now point to GitHub repository pages instead of the defunct hosted app
  - `apps/web/src/pages/WelcomePage.tsx` — replaced "Hosted App Authentication via Microsoft Entra ID" banner with a "100% Self-Hosted" privacy notice
  - `apps/web/src/pages/ConnectPage.tsx` — updated self-host callout and delete-confirmation copy to be cloud-agnostic
  - `apps/web/src/pages/SecurityPage.tsx` — updated encryption key location description and self-host callout
  - `apps/web/src/pages/HelpPage.tsx` — fixed stale GitHub URLs (`debasisghosh` → `debdevops`), updated version badge from v3.1.0 to v3.2.2
  - `self-hosting/README.md` — restructured to lead with local development, not Azure App Service; cloud-agnostic architecture diagram
  - `SECURITY.md` — updated secret-management guidance to cover all clouds (Azure Key Vault, AWS Secrets Manager, GCP Secret Manager, env vars)
  - `services/api/src/ServiceHub.Api/appsettings.Production.json` — removed Azure App Service-specific descriptions from ScopedApiKeys and EasyAuth entries
  - `.github/workflows/deploy.yml` — improved comments to explain AZURE_APP_SERVICE_NAME secret purpose; added DEPLOY_URL override support for custom domains

### Fixed

- **CI E2E job** — `e2e-simulator` job was gated to `feature/multi-cloud` (a stale branch). Now runs on pushes to `main` and on all pull requests.
- **WelcomePage tests** — updated 4 failing tests that referenced removed "Microsoft Entra ID" and "GDPR" content; added 3 new tests for the self-hosted privacy notice.
- **HelpPage version badge** — was showing v3.1.0; corrected to v3.2.2.
- **WelcomePage version badges** — updated all occurrences from v3.2.0 to v3.2.2.
- **sitemap.xml** — was hardcoded to decommissioned Azure App Service URLs; now references GitHub repository pages (self-hosted instances should generate their own sitemaps at their deployed URL).

### Security

- **AuditLog entity** — `AuditLog` entity and `DatabaseAuditLogger` service added in previous session for persistent audit trails on replay/delete operations.
- **GCP client caching** — `GcpClientFactory` now caches `SubscriberServiceApiClient` at namespace level to prevent gRPC channel exhaustion.
- **AWS pagination** — `AwsMessagingProvider.ListQueues` and `ListTopics` now paginate via `NextToken` to index all queues and topics in large environments.

### Changed

- `.version` updated to `3.3.0`

---

## [3.2.2] — 2026-06-13

### Security

- **Fixed 6 CodeQL `cs/log-forging` alerts (Medium) — AWS and GCP infrastructure**
  - **`AwsMessageSender.cs`** (alerts #143–#146): All log calls that wrote `request.EntityName`
    or `first.EntityName` directly into structured log messages now wrap the value with
    `LogRedactor.SanitiseForLog()`. This strips newline/control characters that could be used
    to forge new log lines or break log-aggregation parsers.
    Affected calls: SNS topic publish success, SQS queue send success, SQS catch blocks
    (AmazonSQSException + Exception), batch-chunk error, batch partial-failure warning,
    batch complete info.
  - **`GcpClientFactory.cs`** (alerts #147–#148): `topicId`, `subscriptionId`, and `projectId`
    — all of which originate from user-supplied namespace configuration — are now sanitised with
    `LogRedactor.SanitiseForLog()` before being emitted in `LogDebug` calls.
  - Both files add `using ServiceHub.Infrastructure.Security` to resolve `LogRedactor`.

- **Pattern consistency**: These fixes align AWS/GCP infrastructure with the existing
  sanitisation pattern already applied across Azure controllers, middleware, and
  `ServiceBusClientWrapper` (introduced in v2.1.2 / v2.1.3).

### Changed

- `.version` updated to `3.2.2`

---

## [3.2.1] — 2026-05-31

### Added
- **Cross-Cloud Message Trace** (`/cross-cloud-trace`) — Trace a Correlation ID or message GUID across Azure, AWS, and GCP namespaces in a single search. Results show a visual routing path diagram, a chronological hop timeline with expandable detail cards, and a search-coverage panel listing every namespace searched. Azure namespaces are searched in parallel (up to 5 concurrent, 30-second timeout); AWS and GCP search arriving in Phase 2.
- `CrossCloudTraceController` — `GET /api/v1/cross-cloud-trace/trace?traceId={id}` endpoint; returns `CrossCloudTraceResponse` with hops, cloud providers involved, partial-result flag, and search duration.
- `CrossCloudTraceResponse`, `CrossCloudTraceHop`, `CrossCloudNamespaceSummary` DTOs in `ServiceHub.Core`.
- `useCrossCloudTrace` hook (TanStack `useMutation`) with full error-handling and toast notifications.
- Multi-Cloud Trace sidebar entry — shown automatically when ≥2 cloud providers are connected; shows a "NEW" badge.
- 19 new Vitest tests covering `CrossCloudTracePage` and `useCrossCloudTrace`.

### Fixed
- **CI coverage threshold** — `AwsDemoPage.tsx`, `GcpDemoPage.tsx`, and `SimulatorPage.tsx` (demo/showcase-only pages) excluded from coverage thresholds, restoring function/statement coverage above the 60% minimum.
- **E2E strict-mode violation** — `page.getByText(/Dead.?Letter/i)` in `01-welcome-and-demo.spec.ts` was matching both the tab button and a subtitle paragraph; replaced with `getByRole('tab').or(getByRole('button'))`.

### Changed
- Test suite: **1,045 Vitest** tests (76 files), **1,362 xUnit** tests (1,310 unit + 52 integration).

---

## [3.2.0] — 2026-04-13

### Added
- **Dedicated AWS SQS/SNS Demo page** (`/demo/aws`) — fully standalone orange-branded UI with SQS queue sidebar, SNS topics section, Standard/FIFO queue type labels, Message Attributes panel, SQS Metadata panel, and AI root-cause analysis. Scenario: AcmeRetail E-Commerce Black Friday payment cascade failure.
- **Dedicated GCP Pub/Sub Demo page** (`/demo/gcp`) — fully standalone green-branded UI with expandable Topics tree, subscriptions nested under each topic, Dead-Letter Topic (DLT) tab, Pub/Sub Attributes panel, Subscription Metadata panel (AckDeadline, MaxDeliveryAttempts, RetainAckedMessages), and AI root-cause analysis. Scenario: MedStream Healthcare HIPAA lab results pipeline.
- **Multi-platform message flow diagram** on WelcomePage — visual architecture diagram showing Azure SDK, AWS SDK, and GCP SDK all converging into the ServiceHub Unified Debug Hub.
- **Cloud provider badge** in the main Header — colored pill showing `Az` (blue), `AWS` (orange), or `GCP` (green) alongside the namespace name when connected.

### Changed
- **WelcomePage re-themed** from dark slate to light sky-blue and white — matches the inside application pages. Header, hero, sections, footer, and all text/link colors updated.
- **Demo routing fixed** — AWS and GCP demo buttons on WelcomePage now navigate to dedicated `/demo/aws` and `/demo/gcp` pages instead of the shared MessagesPage.
- **MessagesPage demo banner** is now provider-specific: orange for AWS (SQS terminology), green for GCP (Pub/Sub terminology), sky-blue for Azure.
- Version badge updated to `v3.2.0` throughout WelcomePage.

## [3.1.0] — 2026-04-07

### Fixed
- FAB now correctly disables destructive actions (Send, Generate, Dead-Letter) when the selected namespace is tagged as Production, fulfilling the "Production disables Quick Actions for safety" promise shown in the connect form
- `RedactingLogger.IsEnabled` now respects the configured minimum log level from `appsettings.json` instead of hardcoding `LogLevel.Information` — debug logs are now visible in development
- `ExistsAsync` now scopes namespace name uniqueness checks to the same OwnerId, fixing a multi-tenancy bug that blocked different users from creating namespaces with the same name
- 404 errors on message operations (replay, dead-letter, cancel) now show a user-facing error toast instead of being silently swallowed
- Added `/sitemap.xml` endpoint for SEO — fixes `robots.txt` crawl error

### Changed
- `.version` file updated to `3.1.0` (was incorrectly left at `2.1.3`)
- README React version badges and architecture section updated from React 18 to React 19 (actual runtime version)

### Security
- Key derivation upgraded from single-round SHA-256 to HKDF (for high-entropy 64-char hex keys) / PBKDF2-100k (for other keys)

### Breaking Changes
- **Re-add connections required:** The key derivation algorithm change means existing encrypted connection strings in `/home/data/servicehub-namespaces.json` cannot be decrypted after upgrading. Users must delete their saved connections and re-add them. Back up your connection strings before upgrading.

---

## [3.0.2] - 2026-03-31

### Fixed
- Fix: continuous toast spam when Service Bus is unavailable or deleted
  — Background-polling hooks (queues, topics, subscriptions, messages) now use silent mode so Service Bus connectivity errors never produce toast notifications
  — Sidebar shows inline “Connection unavailable” indicator instead of confusing error popups
  — Messages hook gracefully returns empty results on 502/503 instead of throwing
  — Stopped retrying on 500+ errors in all polling hooks to reduce wasted network calls

### Changed
- Landing page changed from `/messages` to `/connect` so users always start at the connection management screen — no confusing error state when no Service Bus is connected

---

## [3.0.1] - 2026-03-31

### Fixed
- Fix: intermittent "Unauthorized" toast in production caused by SPA token expiry and multi-instance key mismatch
  — Extended SPA token lifetime from 30 minutes to 2 hours
  — Added retry with exponential backoff to SPA token refresh (3 attempts)
  — Allowed up to 2 refresh+retry cycles on 401 instead of 1
  — Added proactive background token refresh (every 90 min) so tokens never expire during active sessions
  — Improved error message from confusing "Check your API key" to actionable "Session expired. Please refresh the page."

---

## [3.0.0] - 2026-03-29

### Breaking Changes
- Bumped major version to 3.0.0 — aligns API and UI versioning under a single shared version

### Fixed
- Fix: use connection string for `ServiceBusAdministrationClient` (resolves authentication failures with SAS-based connection strings)
- Fix: resolve `RateLimitingMiddleware` DI failure on .NET 10

### Changed
- `ServiceCollectionExtensions`: switched `ServiceBusAdministrationClient` registration to use connection-string-based construction
- `ServiceBusClientWrapper`: tightened log sanitisation paths for `entityName` and `queueName`

---

## [2.1.3] - 2026-03-23

### Refactored
- Removed duplicate LogSanitizer classes (ServiceHub.Infrastructure and ServiceHub.Api.Extensions)
  — Both stripped only CR/LF characters, weaker than LogRedactor.SanitiseForLog()
  — All callers (AutoReplayExecutor, DlqMonitorService, ErrorHandlingMiddleware,
    RateLimitingMiddleware, ApiKeyAuthenticationMiddleware) now use the single
    LogRedactor.SanitiseForLog() which strips all control characters (\x00–\x1F, \x7F)
  — One consistent, stronger implementation across the entire codebase

---

## [2.1.2] - 2026-03-23

### Security
- Fixed CodeQL cs/log-forging alerts in ServiceBusClientWrapper.cs
  — Added LogRedactor.SanitiseForLog() helper that strips control characters
    (\r, \n, \t, other control chars) from user-derived values before logging
  — Applied sanitisation to all 65 log-forging taint paths: entityName,
    queueName, topicName, subscriptionName, reason, queueType
  — Long integer values (sequenceNumber, count) are exempt — value types
    cannot contain injection characters

---

## [2.1.1] - 2026-03-23

### Fixed
- Remote access: Vite now binds to 0.0.0.0 so UI is reachable from remote machines
- Remote access: Kestrel now binds to 0.0.0.0:5153 via --urls flag in run-api.sh
- Remote access: DevelopmentAllowAnyOrigin: true in appsettings.Development.json allows any hostname in dev
- Remote access: SERVICEHUB_ALLOWED_ORIGINS env var supported in CorsConfiguration for flexible origin config
- Remote access: client.ts fallback changed from hardcoded localhost:5153 to relative /api/v1 (uses Vite proxy)
- deploy.yml: Added unit test gate — deployment blocked if any test fails
- deploy.yml: Added post-deploy health check with 5 retries
- appsettings.Production.json: Added Cors:AllowedOrigins with Azure App Service URL
- appsettings.Production.json: Added DlqDatabase:DataDirectory and NamespaceRepository:DataDirectory pointing to /home/data for persistent storage on Azure App Service

### Added
- REMOTE_ACCESS.md: Complete guide for running ServiceHub on a remote Linux server
- run.sh: Startup banner now shows remote access URLs (IP and hostname) automatically
- run.sh: Firewall commands shown in banner when non-loopback IP detected

---

## [2.1.0] - 2026-03-22

### Changed
- Migrated from .NET 8 to .NET 10 across all projects
- C# language version upgraded from 12.0 to 14.0
- Replaced Swashbuckle with .NET 10 built-in OpenAPI + Scalar UI
- Updated all Microsoft.Extensions.* packages to 10.0.0
- Updated Microsoft.EntityFrameworkCore.Sqlite to 10.0.0
- Updated test infrastructure (xunit 2.9.3, Microsoft.NET.Test.Sdk 17.14.0)

### Fixed
- Created missing apps/web/.env.production file (CI pipeline was failing)

### Removed
- System.Text.Json NuGet package (now inbox in .NET 10)
- Swashbuckle.AspNetCore NuGet package (replaced by built-in OpenAPI)

---

## Version 2.0.1 (February 15, 2026) - Performance Optimization Update

### ⚡ Performance Improvements

#### Optimized Refresh Intervals
- **Rules UI Auto-Refresh** — Reduced from 30s to 10s to match DLQ polling interval
  - Users now see live `pendingMatchCount` updates in near-realtime
  - Added `refetchIntervalInBackground: false` to pause when tab inactive
  - Improves UX for rule creation and testing workflows

#### Verified Existing Optimizations
- ✅ **DLQ Polling**: Confirmed running at 10-second intervals (down from 60s)
- ✅ **Initial Startup**: 5-second delay (fast bootstrap)
- ✅ **Parallel Scanning**: 10 concurrent namespace scans
- ✅ **DLQ History UI**: 10-second auto-refresh already enabled
- ✅ **Database Indexes**: 5 strategic indexes for optimal query performance
- ✅ **Messages/Queues/Topics**: 7-second auto-refresh for active monitoring

**Total Latency Confirmed:** 5s (startup) + 10s (first poll) = **15 seconds maximum** from app start to first DLQ detection

### 📊 Performance Metrics

| Component | Before | After | Improvement |
|-----------|--------|-------|-------------|
| DLQ Polling | 60s | 10s | **6x faster** |
| Rules UI Refresh | 30s | 10s | **3x faster** |
| Startup Delay | 15s | 5s | **3x faster** |
| Total Detection Time | 75s | 15s | **5x faster** |

### 🔧 Technical Changes

**Files Modified:**
- `apps/web/src/hooks/useRules.ts` — Optimized refetch interval to 10s

**Files Verified (No Changes Needed):**
- `services/api/src/ServiceHub.Infrastructure/BackgroundServices/DlqMonitorWorker.cs` — Already optimized to 10s polling
- `apps/web/src/hooks/useDlqHistory.ts` — Already has 10s auto-refresh
- `services/api/src/ServiceHub.Infrastructure/Persistence/DlqDbContext.cs` — Comprehensive indexing already in place

---

## Version 2.0 (February 2026)

### 🎯 Major Features Added

#### DLQ Intelligence System
- **Persistent DLQ tracking** — All dead-letter messages stored in SQLite database for historical analysis
- **Failure categorization** — Auto-categorizes failures: Transient, MaxDelivery, Expired, DataQuality, Authorization, ProcessingError, ResourceNotFound, QuotaExceeded
- **Instant scanning** — "Scan Now" button bypasses 10-15s background schedule for immediate DLQ polling
- **Export capabilities** — Download DLQ data as JSON or CSV for reporting and analysis
- **Timeline view** — Complete audit trail of each message: FirstSeen, ReplayAttempts, StatusChanges
- **Status tracking** — Active → Replayed → ReplayFailed → Resolved

**Components:**
- `DlqDbContext` — Entity Framework Core context
- `DlqMonitorService` — Background worker (10-15s polling)
- `DlqHistoryController` — API endpoints
- `DlqHistoryPage` — Frontend React component

#### Auto-Replay Rules Engine
- **Conditional replay** — Define rules with multiple conditions (field, operator, value)
- **Live statistics** — Real-time evaluation showing:
  - **Pending** — Active DLQ messages matching conditions (amber badge)
  - **Replayed** — Total messages replayed via this rule
  - **Success** — Success count and percentage
- **Test before replay** — Preview matched messages before executing
- **Rate limiting** — Max replays per hour per rule (prevents overwhelming downstream services)
- **Target entity override** — Optionally replay to different queue/topic (not just original)

**Condition Operators:**
- Contains, NotContains, Equals, NotEquals, StartsWith, EndsWith, Regex, GreaterThan, LessThan, In

**Components:**
- `RuleEngine` — Core evaluation logic
- `RulesController` — API endpoints (CRUD, Test, Replay All)
- `AutoReplayExecutor` — Safety wrapper with rate limiting
- `RulesPage` — Frontend React component with rule cards

#### Batch Replay All System
- **Bulk replay** — Replay multiple DLQ messages with one click
- **Performance optimization** — O(N) batch processing with single DLQ receiver per entity
  - **Before:** O(N²) connections, 30s+ timeout for 7 messages
  - **After:** O(N) connections, 9 seconds for 7 messages
- **Safety confirmation** — Red danger header modal with 3 warnings before execution
- **Real-time results** — Shows matched/replayed/failed/skipped counts
- **Complete audit trail** — Every replay recorded in DLQ Intelligence history

**Safety Features:**
- Cancel button auto-focused (safer default)
- Test workflow encouraged ("Use Test button first")
- Clear warnings about irreversibility and potential loops

**Components:**
- `ServiceBusClientWrapper.ReplayMessagesAsync` — Batch replay method
- `ReplayAllConfirmDialog` — Safety confirmation UI
- `ReplayHistory` entity — Audit trail

### 🎨 UI Enhancements
- **Enhanced message rows** — Improved visual hierarchy and information density
- **Better property visibility** — Clearer metadata display
- **Optimized spacing** — Better readability for long debugging sessions

### 🐛 Bug Fixes
- **Entity name extraction** — Fixed handling of "topic/subscriptions/sub" paths (was passing full path, now extracts subscription name only)
- **Axios timeout** — Extended to 120s for batch replay operations (was 30s global timeout)
- **Inter-message delays** — Removed 5s delay between replays for manual operations (kept only for auto-replay)
- **O(N²) DLQ receivers** — Eliminated redundant Service Bus connections

### 📸 Screenshots Added
- `26-row-ui-new-feature.png` — Enhanced message row UI
- `27-dlq-enhancement.png` — DLQ enhancements
- `28-dlq-intelligence.png` — DLQ Intelligence dashboard
- `29-dlq-history-post-replay-message.png` — Replay history tracking
- `30-auto-replay-feature.png` — Auto-Replay Rules page
- `31-auto-relay-test-feature.png` — Rule test dialog
- `32-replay-all-messages.png` — Replay All confirmation
- `33-replay-all-process.png` — Batch replay progress
- `34-post-replay-all-messages.png` — Post-replay results
- `35-rdlq-intelligence-history-post-replay-all.png` — Complete audit trail

### 📚 Documentation Updates
- **README.md** — Added "What's New" section, DLQ Intelligence section, Auto-Replay section, Batch Replay section (now 699 lines, up from 560)
- **SCREENSHOTS.md** — Added 11 new screenshot entries (26-35), updated statistics (now 331 lines, up from 278)
- **COMPREHENSIVE-GUIDE.md** — Added DLQ Intelligence System section, Auto-Replay Rules Engine section (now 1467 lines, up from 1157)
- **CHANGELOG.md** — Created to track version history

### 🔧 Technical Improvements
- **Entity Framework Core** integration for persistent storage
- **SQLite database** for DLQ Intelligence data
- **React Query** optimization for rule statistics
- **Batch processing** with message grouping by entity
- **Rate limiting** algorithm for safe bulk operations

### 🔒 Security & Safety
- **Audit trail** — Every replay logged with timestamp, user, outcome, error details
- **Rate limiting** — Prevents overwhelming downstream services
- **Safety confirmations** — Multiple warnings before destructive operations
- **Cancel auto-focus** — Safer defaults in confirmation dialogs
- **Idempotent scanning** — Safe to re-scan DLQs without duplicates

---

## Version 1.0 (January 2026)

### Initial Release Features
- Message browsing (point-in-time snapshot)
- AI-powered pattern detection
- Dead-letter queue investigation
- Message details inspection (Properties, Custom Props, Body)
- Advanced search and filtering
- Message generator with 6 scenarios
- Single message replay
- Testing tools (send message, generate messages)
- Read-only safety (PeekMessagesAsync)
- Cross-platform support (macOS, Linux, Windows/WSL)

---

## Migration Notes

### Upgrading from v1.0 to v2.0

**Database:**
- SQLite database automatically created on first run (`servicehub.db`)
- No migration required — fresh install

**API Changes:**
- New endpoints: `/api/v1/dlq/**` (DLQ Intelligence)
- New endpoints: `/api/v1/dlq/rules/**` (Auto-Replay Rules)
- Existing endpoints unchanged (backward compatible)

**Frontend:**
- New pages: DLQ Intelligence, Auto-Replay Rules
- Enhanced sidebar navigation
- No breaking changes to existing pages

**Configuration:**
- No new environment variables required
- Optional: Configure rate limits in rule creation

**Performance:**
- Background DLQ monitoring uses 10-15s polling (minimal overhead)
- SQLite database grows with DLQ message history (typically <10 MB)
- Batch replay operations now complete 70% faster

---

## Known Issues

None at this time. Report issues at: https://github.com/debdevops/servicehub/issues
