const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { client } = require("./helpers/account-screen-client.cjs");
const { deferred, harness, loadSource } = require("./helpers/account-screen-harness.cjs");

// Actual route/account controller and shared UI. Transport, hooks and native
// hosts are synthetic, and the unchanged repair component is a mount sentinel.
// These checks do not establish browser rendering, database RLS or repair RPC behavior.
// Stage 7B.1 intentionally gates the whole resource when any required child read fails.
const file = "src/app/event/[id].tsx";
const { tokens } = loadSource("src/components/couply-tokens.ts", {});
const moment = (extra = {}) => ({
  id: "event-1", creator_id: "a", couple_id: "couple-1", event_type: "friction",
  category: "communication", intensity: 3, shared_topic: "Our chosen topic",
  visibility: "ours", created_at: "2026-11-08T12:00:00Z", ...extra,
});
const perspective = (author_id, extra = {}) => ({
  id: `perspective-${author_id}`, event_id: "event-1", author_id,
  perspective_text: `${author_id} perspective`, sharing_status: "submitted", ...extra,
});
function transport() {
  const db = client();
  db.event = moment();
  db.reflections = [{ event_id: "event-1", author_id: "a", note: "A PRIVATE NOTE" }];
  db.perspectives = [perspective("a"), perspective("b")];
  db.defaultRead = async (call) => {
    const user = db.tokens.get(call.headers.Authorization?.replace("Bearer ", ""))?.id;
    const parent = db.event;
    const visible = parent && db.memberships.get(user) === parent.couple_id &&
      (parent.visibility === "ours" || parent.creator_id === user);
    const matches = (row) => call.filters.every(([key, value]) => row[key] === value);
    const columns = call.columns.split(",").map((key) => key.trim());
    const project = (row) => Object.fromEntries(columns.map((key) => [key, row[key]]));
    let data;
    if (call.table === "relationship_events") data = visible && matches(parent) ? project(parent) : null;
    else if (call.table === "event_private_reflections") {
      const row = db.reflections.find((row) => row.author_id === user && matches(row));
      data = row ? project(row) : null;
    } else if (call.table === "couple_members") data = db.memberships.has(user) ? { couple_id: db.memberships.get(user) } : null;
    else if (call.table === "event_repair_states") data = db.repairs.filter(row => visible && matches(row) && (row.user_id === user || row.sharing_status === "shared")).map(project);
    else data = db.perspectives.filter((row) => visible && matches(row) &&
      (row.author_id === user || row.sharing_status === "submitted")).map(project);
    return { data, error: null };
  };
  db.read = (call) => db.defaultRead(call);
  db.supabase.from = (table) => {
    assert.ok(["relationship_events", "event_private_reflections", "event_perspectives", "couple_members", "event_repair_states"].includes(table), `Unexpected read: ${table}`);
    const call = { table, filters: [], headers: {} };
    return {
      select(columns) { assert.doesNotMatch(columns, /\*|\(/); call.columns = columns; return this; },
      eq(key, value) { call.filters.push([key, value]); return this; },
      maybeSingle() { return this; },
      setHeader(key, value) { call.headers[key] = value; return this; },
      then(resolve, reject) { db.reads.push(call); return Promise.resolve().then(() => db.read(call)).then(resolve, reject); },
    };
  };
  // Fixture effects only, for testing the screen's existing handlers and payloads.
  db.respond = async (call) => {
    const user = db.tokens.get(call.headers.Authorization?.replace("Bearer ", ""))?.id;
    assert.equal(call.args.p_event_id, db.event?.id);
    assert.equal(db.memberships.get(user), db.event.couple_id);
    if (call.name === "set_moment_visibility") {
      assert.equal(user, db.event.creator_id);
      db.event.visibility = call.args.p_visibility;
      db.event.shared_topic = call.args.p_shared_topic;
      if (db.event.visibility === "mine") db.perspectives.forEach((row) => { row.sharing_status = "suspended"; });
      return { data: db.event.id, error: null };
    }
    if (call.name === "submit_event_perspective") {
      assert.equal(db.event.visibility, "ours");
      db.perspectives = db.perspectives.filter((row) => row.author_id !== user);
      db.perspectives.push(perspective(user, { perspective_text: call.args.p_perspective_text }));
      return { data: `perspective-${user}`, error: null };
    }
    if (call.name === "withdraw_event_perspective") {
      const before = db.perspectives.length;
      db.perspectives = db.perspectives.filter((row) => row.author_id !== user);
      return { data: before !== db.perspectives.length, error: null };
    }
    assert.equal(call.name, "delete_relationship_event");
    assert.equal(user, db.event.creator_id);
    db.event = null;
    return { data: true, error: null };
  };
  return db;
}
async function setup(t, configure, params = { id: "event-1" }, realRepair = false, accessClock) {
  const db = transport(); configure?.(db);
  const ui = harness(db, file, { params, realRepair, accessClock, imports: {
    "@/components/EventRepairSection": { EventRepairSection: function EventRepairSection() { return null; } },
  } });
  t.after(ui.unmount); await ui.flush();
  return { db, ui };
}
const text = (node) => Array.isArray(node) ? node.map(text).join("") : node && typeof node === "object"
  ? text(node.props?.children) : typeof node === "string" ? node : "";
const style = (value) => Array.isArray(value) ? Object.assign({}, ...value.map(style)) : value || {};
const components = (ui, name) => ui.components().filter((node) => node.type.name === name);
const repairs = (ui) => components(ui, "EventRepairSection");
const heading = (ui, label) => ui.nodes().find((node) => node.type === "Text" && node.props.accessibilityRole === "header" && text(node) === label);
const change = async (ui, label, value) => { ui.find(label).props.onChangeText(value); await ui.flush(); };
const ACCESS_FAILURE = "We couldn't verify access to this moment. Try again when you're connected.";
const LOAD_FAILURE = ACCESS_FAILURE + "Try again";
const PERSPECTIVE_FAILURE = ACCESS_FAILURE;
const UPDATE_FAILURE = "We couldn't confirm this update. Reopen the moment to check its current state before trying again.";
const backendError = () => ({
  message: "PRIVATE_BACKEND_MESSAGE SELECT private_column FROM private_relation at secret-host.invalid",
  details: "PRIVATE_BACKEND_DETAILS synthetic-row-identifier",
  hint: "PRIVATE_BACKEND_HINT test-token-canary",
  code: "PRIVATE_BACKEND_CODE",
});
function noBackendDetails(ui) {
  assert.doesNotMatch(ui.text(), /PRIVATE_BACKEND_|private_column|private_relation|secret-host\.invalid|synthetic-row-identifier|test-token-canary/);
}
function unavailablePerspectives(ui) {
  assert.ok(ui.text().includes(PERSPECTIVE_FAILURE));
  assert.ok(ui.nodes().some((node) => node.props.accessibilityRole === "alert" && text(node) === PERSPECTIVE_FAILURE));
  assert.doesNotMatch(ui.text(), /haven't shared your perspective|hasn't shared a perspective/);
  assert.ok(!ui.nodes().some((node) => node.type === "Text" && ["a perspective", "b perspective"].includes(text(node))), "failed reads must not render contribution text");
  for (const label of ["Your perspective", "Edit my perspective", "Write and share my perspective", "Share my perspective",
    "Withdraw my perspective", "Yes, withdraw", "Keep my perspective", "Cancel perspective editing"]) {
    assert.equal(ui.find(label), undefined, `Unverified perspective control: ${label}`);
  }
  assert.equal(heading(ui, "Your perspective"), undefined);
  assert.equal(heading(ui, "Your partner's perspective"), undefined);
  noBackendDetails(ui);
}
async function prepareUpdate(ui, operation) {
  if (operation === "visibility") {
    await ui.tap("Change moment visibility"); return "Confirm move to Mine";
  }
  if (operation === "sharing") {
    await ui.tap("Share this moment"); await change(ui, "Topic to share", "Only this chosen topic"); return "Confirm sharing";
  }
  if (operation === "submit") {
    await ui.tap("Edit my perspective"); await change(ui, "Your perspective", "Updated deliberate text"); return "Share my perspective";
  }
  assert.equal(operation, "withdraw");
  await ui.tap("Withdraw my perspective"); return "Yes, withdraw";
}

test("context header uses the category and keeps navigation owned by the existing Stack", async (t) => {
  const { ui } = await setup(t);
  assert.ok(heading(ui, "Communication"));
  assert.equal(components(ui, "CouplyHeader")[0].props.onBack, undefined);
  assert.ok(ui.nodes().filter((node) => node.type === "Pressable").every((node) => !/Back/.test(node.props.accessibilityLabel || "")));
  assert.deepEqual(ui.navigations, []);
});

for (const event_type of ["positive", "friction"]) {
  for (const visibility of ["mine", "ours"]) {
    for (const creator_id of ["a", "b"]) {
      test(`${visibility} ${event_type}, creator=${creator_id} preserves visibility, attribution and repair eligibility`, async (t) => {
        const { db, ui } = await setup(t, (db) => {
          db.event = moment({ event_type, visibility, creator_id });
          db.reflections = [{ event_id: "event-1", author_id: creator_id, note: `${creator_id.toUpperCase()} PRIVATE NOTE` }];
        });
        if (visibility === "mine" && creator_id === "b") {
          assert.match(ui.text(), /This moment is unavailable/g);
          assert.equal(db.reads.length, 2); assert.equal(repairs(ui).length, 0);
          assert.doesNotMatch(ui.text(), /A PRIVATE NOTE|Our chosen topic|Communication/);
          return;
        }
        assert.ok(heading(ui, "Communication"));
        assert.match(ui.text(), event_type === "positive" ? /A GOOD MOMENT/ : /SOMETHING FELT OFF/);
        assert.deepEqual(components(ui, "CouplyStatusPill").map((node) => node.props.label), [visibility === "mine" ? "Mine · Private" : "Ours · Shared"]);
        assert.match(ui.text(), creator_id === "a" ? /by you/ : /by your partner/);
        assert.ok(ui.text().includes(new Date(db.event.created_at).toLocaleString()));
        assert.equal(repairs(ui).length, event_type === "friction" ? 1 : 0);
        if (event_type === "positive") assert.doesNotMatch(ui.text(), /reported intensity/);
        else assert.match(ui.text(), creator_id === "a" ? /Your reported intensity: 3 \/ 5/ : /Recorder's reported intensity: 3 \/ 5/);
        if (creator_id === "b") {
          assert.equal(ui.find("Change moment visibility"), undefined);
          assert.equal(ui.find("Delete moment"), undefined);
          assert.doesNotMatch(ui.text(), /A PRIVATE NOTE/);
        }
        assert.equal(db.writes.length, 0);
      });
    }
  }
}

test("positive accents are presentation only and do not add an outcome or repair phase", async (t) => {
  const { ui } = await setup(t, (db) => { db.event.event_type = "positive"; });
  const card = components(ui, "CouplySectionCard")[0];
  assert.equal(style(card.props.style).borderColor, tokens.colors.celebrationBorder);
  assert.doesNotMatch(ui.text(), /Reconnected|In care|Reconnecting|mutual repair|repair journey/i);
});

test("private reflection retains its author filter and lilac privacy treatment", async (t) => {
  const { db, ui } = await setup(t);
  const reflection = components(ui, "CouplySectionCard").find((node) => text(node).includes("My private reflection"));
  assert.equal(reflection.props.variant, "lilac");
  assert.match(ui.text(), /Private — only you can see this reflection/);
  const call = db.reads.find((call) => call.table === "event_private_reflections");
  assert.deepEqual(call.filters, [["event_id", "event-1"], ["author_id", "a"]]);
  assert.equal(call.headers.Authorization, "Bearer a-token");
});

for (const visibility of ["mine", "ours"]) {
  test(`shared topic on ${visibility} follows the existing visibility condition`, async (t) => {
    const { ui } = await setup(t, (db) => { db.event.visibility = visibility; });
    assert.equal(Boolean(heading(ui, "Shared topic")), visibility === "ours");
    assert.equal(ui.text().includes("Our chosen topic"), visibility === "ours");
    if (visibility === "ours") {
      const card = components(ui, "CouplySectionCard").find((node) => text(node).startsWith("Shared topic"));
      assert.equal(card.props.variant, "blush");
    }
  });
}

for (const own of ["submitted", "suspended"]) {
  for (const partner of ["submitted", "suspended"]) {
    test(`own=${own}, partner=${partner} keeps real authored perspectives separate`, async (t) => {
      const { ui } = await setup(t, (db) => {
        db.perspectives = [perspective("a", { sharing_status: own }), perspective("b", { sharing_status: partner })];
      });
      assert.ok(heading(ui, "Your perspective")); assert.ok(heading(ui, "Your partner's perspective"));
      assert.match(ui.text(), /a perspective/);
      assert.match(ui.text(), own === "submitted" ? /Shared with your partner/ : /Not shared — only you can see this/);
      assert.equal(ui.text().includes("b perspective"), partner === "submitted");
      assert.match(ui.text(), /Sharing a perspective does not mean agreement or repair/);
    });
  }
}

test("a suspended partner row is not rendered even from an adversarial transport response", async (t) => {
  const { ui } = await setup(t, (db) => {
    const original = db.read;
    db.read = (call) => call.table === "event_perspectives" ? Promise.resolve({
      data: [perspective("a"), perspective("b", { perspective_text: "SUSPENDED_PARTNER_CANARY", sharing_status: "suspended" })], error: null,
    }) : original(call);
  });
  assert.doesNotMatch(ui.text(), /SUSPENDED_PARTNER_CANARY/);
});

test("Mine hides perspective controls and content without inferring that retained contributions were deleted", async (t) => {
  const { ui } = await setup(t, (db) => { db.event.visibility = "mine"; });
  assert.equal(heading(ui, "Our perspectives"), undefined);
  assert.doesNotMatch(ui.text(), /a perspective|b perspective|contributions were deleted/);
  assert.equal(ui.find("Edit my perspective"), undefined);
});

for (const sharing_status of ["submitted", "suspended"]) {
  test(`editing ${sharing_status} keeps the existing draft prefill and cancel behavior`, async (t) => {
    const { db, ui } = await setup(t, (db) => { db.perspectives[0].sharing_status = sharing_status; });
    await ui.tap(sharing_status === "submitted" ? "Edit my perspective" : "Write and share my perspective");
    assert.equal(ui.find("Your perspective").props.value, sharing_status === "submitted" ? "a perspective" : "");
    assert.equal(ui.find("Your perspective").props.multiline, true);
    await change(ui, "Your perspective", "An unsent change");
    await ui.tap("Cancel perspective editing");
    assert.equal(ui.find("Your perspective"), undefined);
    assert.equal(db.writes.length, 0);
  });
}

test("explicit perspective submission sends only trimmed own text with the validated bearer", async (t) => {
  const { db, ui } = await setup(t, (db) => { db.perspectives = [perspective("b")]; });
  await ui.tap("Write and share my perspective");
  assert.equal(ui.find("Share my perspective").props.disabled, true);
  assert.deepEqual(ui.find("Share my perspective").props.accessibilityState, { disabled: true });
  await change(ui, "Your perspective", "  My deliberate shared text  ");
  await ui.tap("Share my perspective");
  assert.equal(db.writes.length, 1);
  assert.equal(db.writes[0].name, "submit_event_perspective");
  assert.deepEqual(db.writes[0].args, { p_event_id: "event-1", p_perspective_text: "My deliberate shared text" });
  assert.equal(db.writes[0].headers.Authorization, "Bearer a-token");
  assert.match(ui.text(), /Your perspective was shared/);
});

test("pending perspective submission disables editing and rejects duplicate retained dispatch", async (t) => {
  const { db, ui } = await setup(t);
  const pending = deferred(), original = db.respond;
  db.respond = (call) => pending.promise.then(() => original(call));
  await ui.tap("Edit my perspective"); await change(ui, "Your perspective", "Pending shared text");
  const save = ui.find("Share my perspective").props.onPress;
  void save(); await ui.flush(); void save(); await ui.flush();
  assert.equal(db.writes.length, 1);
  assert.equal(ui.find("Share my perspective").props.disabled, true);
  assert.equal(ui.find("Your perspective").props.editable, false);
  assert.equal(ui.find("Cancel perspective editing").props.accessibilityState.disabled, true);
  pending.resolve(); await ui.flush();
});

test("perspective withdrawal keeps confirmation, cancellation and author-only effects", async (t) => {
  const { db, ui } = await setup(t);
  await ui.tap("Withdraw my perspective");
  assert.match(ui.text(), /Withdrawing permanently deletes your perspective/);
  assert.equal(db.writes.length, 0);
  await ui.tap("Keep my perspective"); assert.equal(ui.find("Yes, withdraw"), undefined);
  await ui.tap("Withdraw my perspective"); await ui.tap("Yes, withdraw");
  assert.equal(db.writes[0].name, "withdraw_event_perspective");
  assert.deepEqual(db.writes[0].args, { p_event_id: "event-1" });
  assert.match(ui.text(), /Your perspective was withdrawn/);
  assert.deepEqual(db.perspectives.map((row) => row.author_id), ["b"]);
});

test("sharing a Mine moment starts with a blank topic and never copies the private reflection", async (t) => {
  const { db, ui } = await setup(t, (db) => { db.event.visibility = "mine"; db.event.shared_topic = null; });
  await ui.tap("Share this moment");
  assert.equal(ui.find("Topic to share").props.value, "");
  assert.equal(ui.find("Confirm sharing").props.disabled, true);
  assert.match(ui.text(), /Your private reflection and personal repair update are not automatically shared/);
  await change(ui, "Topic to share", "Only this chosen topic"); await ui.tap("Confirm sharing");
  assert.deepEqual(db.writes[0].args, { p_event_id: "event-1", p_visibility: "ours", p_shared_topic: "Only this chosen topic" });
  assert.equal(db.writes[0].headers.Authorization, "Bearer a-token");
  assert.equal(db.event.shared_topic.includes("A PRIVATE NOTE"), false);
});

test("visibility cancellation makes no write and the Ours-to-Mine-to-Ours cycle does not resubmit perspectives", async (t) => {
  const { db, ui } = await setup(t);
  await ui.tap("Change moment visibility");
  assert.match(ui.text(), /Information previously seen cannot be recalled/);
  await ui.tap("Cancel visibility change"); assert.equal(db.writes.length, 0);
  await ui.tap("Change moment visibility"); await ui.tap("Confirm move to Mine");
  assert.equal(db.event.shared_topic, null);
  await ui.tap("Share this moment"); await change(ui, "Topic to share", "Chosen again"); await ui.tap("Confirm sharing");
  assert.ok(db.perspectives.every((row) => row.sharing_status === "suspended"));
  assert.deepEqual(db.writes.map((call) => call.name), ["set_moment_visibility", "set_moment_visibility"]);
  assert.doesNotMatch(ui.text(), /b perspective/);
});

test("deletion stays an explicit inline confirmation with the full partner-contribution warning", async (t) => {
  const { db, ui } = await setup(t);
  await ui.tap("Delete moment");
  assert.ok(heading(ui, "Delete this moment?"));
  assert.match(ui.text(), /including contributions from your partner\. This cannot be undone/);
  assert.equal(ui.find("Yes, delete permanently").props.accessibilityState.disabled, false);
  await ui.tap("Cancel deletion");
  assert.equal(ui.find("Yes, delete permanently"), undefined);
  assert.equal(db.writes.length, 0); assert.deepEqual(ui.navigations, []);
});

for (const visibility of ["mine", "ours"]) {
  test(`the unchanged repair boundary on ${visibility} receives the exact identity, key and authority callbacks`, async (t) => {
    const { ui } = await setup(t, (db) => { db.event.visibility = visibility; });
    const repair = repairs(ui)[0];
    assert.equal(repair.key, "event-1:a");
    assert.deepEqual(Object.keys(repair.props).sort(), ["authorize", "eventId", "isCurrent", "resource", "userId", "visibility"]);
    assert.equal(repair.props.eventId, "event-1"); assert.equal(repair.props.userId, "a");
    assert.equal(repair.props.visibility, visibility);
    assert.equal(repair.props.isCurrent(), true); assert.equal(await repair.props.authorize(), "a-token");
    await ui.switchAccount("b"); assert.equal(repair.props.isCurrent(), false);
  });
}

test("pending parent loading never renders protected sections or new recovery actions", async (t) => {
  const pending = deferred();
  const { ui } = await setup(t, (db) => { db.read = () => pending.promise; });
  assert.match(ui.text(), /Checking access/);
  assert.equal(repairs(ui).length, 0); assert.equal(ui.nodes().filter((node) => node.type === "Pressable").length, 0);
  pending.resolve({ data: null, error: null }); await ui.flush();
  assert.match(ui.text(), /This moment is unavailable/g);
});

test("missing event IDs and signed-out accounts cannot trigger data reads", async (t) => {
  const missing = await setup(t, undefined, {});
  assert.match(missing.ui.text(), /Invalid event/); assert.equal(missing.db.reads.length, 0);
  const signedOut = await setup(t, (db) => db.emit(null));
  assert.equal(signedOut.db.reads.length, 0); assert.ok(signedOut.ui.navigations.includes("/"));
});

for (const table of ["relationship_events", "event_private_reflections", "event_perspectives"]) {
  test(`${table} errors use fixed copy and never present backend details`, async (t) => {
    const { db, ui } = await setup(t, (db) => {
      const original = db.read;
      db.read = (call) => call.table === table ? Promise.resolve({ data: null, error: backendError() }) : original(call);
    });
    noBackendDetails(ui);
    assert.equal(heading(ui, "Communication"), undefined);
    assert.equal(ui.text(), LOAD_FAILURE);
    assert.equal(repairs(ui).length, 0);
    if (table === "event_perspectives") unavailablePerspectives(ui);
    assert.equal(db.writes.length, 0);
  });
}

test("the full resource read inventory pins every request to the verified bearer", async (t) => {
  const { db } = await setup(t);
  assert.deepEqual(db.reads.map((call) => call.table), ["couple_members", "relationship_events", "event_private_reflections", "event_perspectives", "event_repair_states", "couple_members", "relationship_events"]);
  assert.deepEqual(db.reads[1].columns.split(",").map((part) => part.trim()), ["id", "couple_id", "creator_id", "event_type", "category", "intensity", "shared_topic", "visibility", "created_at"]);
  assert.equal(db.reads[2].columns, "note");
  assert.equal(db.reads[3].columns, "id, author_id, perspective_text, sharing_status");
  assert.ok(db.reads.every((call) => call.headers.Authorization === "Bearer a-token"));
  assert.equal(db.writes.length, 0); assert.equal(db.channels.length, 0);
});

test("late Account A content cannot repopulate the mounted Account B route", async (t) => {
  const pending = deferred();
  const { db, ui } = await setup(t, (db) => {
    const original = db.read;
    db.read = (call) => call.table === "event_private_reflections" && call.headers.Authorization === "Bearer a-token" ? pending.promise : original(call);
  });
  await ui.switchAccount("b");
  pending.resolve({ data: { note: "LATE A PRIVATE NOTE" }, error: null }); await ui.flush();
  assert.doesNotMatch(ui.text(), /LATE A PRIVATE NOTE|A PRIVATE NOTE/);
  assert.equal(repairs(ui)[0].props.userId, "b");
  assert.equal(db.writes.length, 0);
});

test("page styles support narrow widths, inherited text scaling and the existing Stack's safe-area ownership", async (t) => {
  const longText = "My own long perspective. ".repeat(80) + "\nLast line.";
  const { ui } = await setup(t, (db) => { db.perspectives[0].perspective_text = longText; });
  assert.deepEqual(components(ui, "CouplyPage")[0].props.edges, ["left", "right", "bottom"]);
  const column = ui.nodes().find((node) => style(node.props.style).maxWidth === tokens.layout.maxContentWidth);
  assert.equal(style(column.props.style).width, "100%");
  const top = components(ui, "CouplySectionCard")[0].props.children[0];
  assert.equal(style(top.props.style).flexWrap, "wrap");
  const scroll = ui.nodes().find((node) => node.type === "ScrollView");
  assert.equal(style(scroll.props.style).flex, 1); assert.equal(scroll.props.keyboardShouldPersistTaps, "handled");
  const ownText = ui.nodes().find((node) => node.type === "Text" && node.props.children === longText);
  assert.ok(ownText); assert.equal(ownText.props.numberOfLines, undefined); assert.notEqual(ownText.props.allowFontScaling, false);
  for (const button of ui.nodes().filter((node) => node.type === "Pressable")) {
    assert.ok(button.props.accessibilityLabel);
    assert.equal(button.props.accessibilityRole, "button");
    assert.ok(style(button.props.style).minHeight >= tokens.layout.minTouchTarget);
  }
});

test("section order keeps repair between private reflection and actual perspectives", async (t) => {
  const { ui } = await setup(t);
  // The sentinel resolves to null; component order still captures the exact mount position.
  const order = ui.components().filter((node) => ["EventRepairSection", "CouplySectionCard"].includes(node.type.name));
  const repairIndex = order.findIndex((node) => node.type.name === "EventRepairSection");
  assert.ok(text(order[repairIndex - 1]).startsWith("My private reflection"));
  assert.ok(text(order[repairIndex + 1]).includes("Our perspectives"));
});

test("source introduces no legacy schema, preview dependencies or new write entry points", () => {
  const source = readFileSync(path.join(__dirname, "..", file), "utf8");
  assert.doesNotMatch(source, /repair_method|reconnected_at|event\.status|RepairPreviewContext|UserIdentityContext|previewPerspective|alex|samShared|closingCheckIn|sharedTakeaway/i);
  assert.deepEqual([...source.matchAll(/\.rpc\("([^"]+)"/g)].map((match) => match[1]), ["set_moment_visibility", "submit_event_perspective", "withdraw_event_perspective", "delete_relationship_event"]);
});

for (const [name, data] of [["empty", []], ["nonempty", [perspective("a"), perspective("b")]]]) {
  test(`a perspective error with ${name} data is unavailable, never an empty or successful read`, async (t) => {
    const { db, ui } = await setup(t, (db) => {
      const original = db.read;
      db.read = (call) => call.table === "event_perspectives" ? Promise.resolve({ data, error: backendError() }) : original(call);
    });
    unavailablePerspectives(ui);
    assert.equal(heading(ui, "Communication"), undefined); assert.doesNotMatch(ui.text(), /A PRIVATE NOTE/);
    assert.equal(ui.find("Change moment visibility"), undefined); assert.equal(ui.find("Delete moment"), undefined);
    assert.equal(repairs(ui).length, 0);
    assert.equal(db.reads.length, 4); assert.equal(db.writes.length, 0);
    await ui.flush(); assert.equal(db.reads.length, 4, "no immediate automatic retry");
    assert.ok(ui.find("Check moment access again"));
  });
}

for (const [name, data] of [["null", null], ["undefined", undefined], ["object", {}], ["array-like", { length: 0 }], ["text", "unexpected"], ["number", 0], ["boolean", false]]) {
  test(`successful transport with ${name} perspective data is not verified absence`, async (t) => {
    const { db, ui } = await setup(t, (db) => {
      const original = db.read;
      db.read = (call) => call.table === "event_perspectives" ? Promise.resolve({ data, error: null }) : original(call);
    });
    unavailablePerspectives(ui);
    assert.equal(heading(ui, "Communication"), undefined); assert.equal(db.writes.length, 0);
  });
}

for (const response of [null, undefined]) {
  test(`a wholly ${String(response)} perspective response also remains failed after parent verification`, async (t) => {
    const { ui } = await setup(t, (db) => {
      const original = db.read;
      db.read = (call) => call.table === "event_perspectives" ? Promise.resolve(response) : original(call);
    });
    assert.equal(heading(ui, "Communication"), undefined); unavailablePerspectives(ui);
  });
}

test("only a successful empty perspective array renders the existing absence messages and write entry", async (t) => {
  const { db, ui } = await setup(t, (db) => { db.perspectives = []; });
  assert.match(ui.text(), /haven't shared your perspective yet/);
  assert.match(ui.text(), /No partner perspective is currently shared with you/);
  assert.ok(ui.find("Write and share my perspective"));
  assert.equal(ui.find("Withdraw my perspective"), undefined);
  assert.equal(ui.text().includes(PERSPECTIVE_FAILURE), false);
  assert.equal(db.writes.length, 0);
});

for (const table of ["relationship_events", "event_private_reflections", "event_perspectives"]) {
  for (const form of ["Error", "object"]) {
    test(`a rejected ${table} request (${form}) preserves full-load failure with fixed copy`, async (t) => {
      const { db, ui } = await setup(t, (db) => {
        const original = db.read;
        db.read = (call) => call.table === table ? Promise.reject(form === "Error" ? Object.assign(new Error(backendError().message), backendError()) : backendError()) : original(call);
      });
      assert.equal(ui.text(), LOAD_FAILURE);
      assert.equal(heading(ui, "Communication"), undefined);
      assert.ok(ui.text().includes(PERSPECTIVE_FAILURE), "every required read failure closes the resource gate");
      assert.equal(repairs(ui).length, 0); noBackendDetails(ui);
      assert.equal(db.writes.length, 0);
    });
  }
}

for (const api of ["getSession", "getUser"]) {
  test(`thrown initial ${api} verification is sanitized without inferring an expired session`, async (t) => {
    const { db, ui } = await setup(t, (db) => { db[api] = async () => { throw Object.assign(new Error(backendError().message), backendError()); }; });
    assert.equal(ui.text(), LOAD_FAILURE); noBackendDetails(ui);
    assert.equal(db.reads.length, 0); assert.equal(db.writes.length, 0);
    assert.deepEqual(ui.navigations, [], "retain the existing thrown-authentication path");
  });
}

for (const thrown of [false, true]) {
  test(`post-read identity verification failure, thrown=${thrown}, never publishes private data`, async (t) => {
    const { db, ui } = await setup(t, (db) => {
      const original = db.getUser; let checks = 0;
      db.getUser = async (token) => {
        if (++checks !== 2) return original(token);
        if (thrown) throw Object.assign(new Error(backendError().message), backendError());
        return { data: { user: null }, error: backendError() };
      };
    });
    assert.equal(heading(ui, "Communication"), undefined);
    assert.doesNotMatch(ui.text(), /A PRIVATE NOTE|a perspective|b perspective/); noBackendDetails(ui);
    if (thrown) assert.equal(ui.text(), LOAD_FAILURE);
    else assert.ok(ui.navigations.includes("/"));
    assert.equal(db.writes.length, 0);
  });
}

const operationResults = {
  visibility: "Moment moved to Mine. Shared topic cleared.",
  sharing: "Moment shared with your partner.",
  submit: "Your perspective was shared.",
  withdraw: "Your perspective was withdrawn.",
};
for (const operation of Object.keys(operationResults)) {
  test(`acknowledged ${operation} is hidden during failure and restored after authorized recovery`, async (t) => {
    const { db, ui } = await setup(t, (db) => {
      if (operation === "sharing") { db.event.visibility = "mine"; db.event.shared_topic = null; }
      const original = db.read;
      db.read = (call) => call.table === "event_perspectives" && db.writes.length
        ? Promise.resolve({ data: [], error: backendError() }) : original(call);
    });
    await ui.tap(await prepareUpdate(ui, operation));
    assert.equal(ui.text().includes(operationResults[operation]), false);
    unavailablePerspectives(ui);
    assert.equal(heading(ui, "Communication"), undefined); assert.equal(db.writes.length, 1);
    assert.equal(db.reads.length, 11, "one full resource validation followed by a child read failure");
    assert.equal(ui.text().includes(UPDATE_FAILURE), false);
    assert.equal(ui.find("Delete moment"), undefined); assert.equal(repairs(ui)[0].props.resource.visible, false);
    db.read=db.defaultRead;await resource(ui).refresh(true);await ui.flush();
    assert.ok(ui.text().includes(operationResults[operation]));assert.equal(db.writes.length,1);
  });
}

test("an acknowledged submission followed by null perspective data still retains its success notice", async (t) => {
  const { db, ui } = await setup(t, (db) => {
    const original = db.read;
    db.read = (call) => call.table === "event_perspectives" && db.writes.length
      ? Promise.resolve({ data: null, error: null }) : original(call);
  });
  await ui.tap(await prepareUpdate(ui, "submit"));
  assert.equal(ui.text().includes(operationResults.submit),false); unavailablePerspectives(ui);
  db.read=db.defaultRead;await resource(ui).refresh(true);await ui.flush();assert.ok(ui.text().includes(operationResults.submit));
  assert.equal(db.writes.length, 1);
});

test("a rejected perspective reload after submission retains the old full-load failure distinction", async (t) => {
  const { db, ui } = await setup(t, (db) => {
    const original = db.read;
    db.read = (call) => call.table === "event_perspectives" && db.writes.length
      ? Promise.reject(new Error(backendError().message)) : original(call);
  });
  await ui.tap(await prepareUpdate(ui, "submit"));
  assert.ok(ui.text().startsWith(LOAD_FAILURE)); assert.equal(ui.text().includes(operationResults.submit),false); noBackendDetails(ui);
  assert.equal(db.writes.length, 1);
  assert.equal(heading(ui, "Communication"), undefined);
});

for (const operation of ["visibility", "submit", "withdraw"]) {
  for (const committed of [false, true]) {
    for (const form of ["returned", "thrown"]) {
      test(`${operation} ${form} error, committed=${committed}, uses uncertainty-safe copy without retry`, async (t) => {
        const { db, ui } = await setup(t);
        const action = await prepareUpdate(ui, operation), original = db.respond, reads = db.reads.length;
        db.respond = async (call) => {
          if (committed) await original(call);
          if (form === "thrown") throw Object.assign(new Error(backendError().message), backendError());
          return { data: null, error: backendError() };
        };
        await ui.tap(action);
        assert.equal(ui.text().includes(UPDATE_FAILURE),false); noBackendDetails(ui);
        assert.equal(db.writes.length, 1); assert.equal(db.reads.length, reads, "no automatic mutation retry or new reconciliation read");
        assert.equal(db.writes[0].headers.Authorization, "Bearer a-token");
        assert.deepEqual(db.writes[0].args, operation === "visibility"
          ? { p_event_id: "event-1", p_visibility: "mine", p_shared_topic: null }
          : operation === "submit" ? { p_event_id: "event-1", p_perspective_text: "Updated deliberate text" } : { p_event_id: "event-1" });
        assert.equal(db.writes[0].name, operation === "visibility" ? "set_moment_visibility" : operation === "submit" ? "submit_event_perspective" : "withdraw_event_perspective");
        assert.equal(ui.text().includes(operationResults[operation]), false);
        assert.doesNotMatch(ui.text(), /Nothing was saved|Nothing was shared|update failed|not saved/i);
        assert.deepEqual(ui.navigations, []);
        await ui.flush(); assert.equal(db.writes.length, 1);
        await resource(ui).refresh(true);await ui.flush();assert.ok(ui.text().includes(UPDATE_FAILURE));assert.equal(db.writes.length,1);
      });
    }
  }
}

for (const api of ["getSession", "getUser"]) {
  test(`thrown pre-update ${api} verification sends no mutation and hides its details`, async (t) => {
    const { db, ui } = await setup(t);
    const action = await prepareUpdate(ui, "submit");
    const original=db[api];db[api] = async () => { throw new Error(backendError().message); };
    await ui.tap(action);
    assert.equal(ui.text().includes(UPDATE_FAILURE),false); noBackendDetails(ui);
    db[api]=original;await resource(ui).refresh(true);await ui.flush();assert.ok(ui.text().includes(UPDATE_FAILURE));
    assert.equal(db.writes.length, 0);
  });
}

for (const operation of ["visibility", "submit", "withdraw"]) {
  test(`${operation} acknowledgment followed by thrown auth recheck does not invent a verified outcome`, async (t) => {
    const { db, ui } = await setup(t);
    const action = await prepareUpdate(ui, operation), original = db.respond, originalUser=db.getUser;
    db.respond = async (call) => {
      const result = await original(call);
      db.getUser = async () => { throw new Error(backendError().message); };
      return result;
    };
    await ui.tap(action);
    assert.equal(ui.text().includes(UPDATE_FAILURE),false); noBackendDetails(ui);
    db.getUser=originalUser;await resource(ui).refresh(true);await ui.flush();assert.ok(ui.text().includes(UPDATE_FAILURE));
    assert.equal(ui.text().includes(operationResults[operation]), false);
    assert.equal(db.writes.length, 1);
  });
}

test("a false perspective-withdrawal acknowledgment keeps its existing response contract", async (t) => {
  const { db, ui } = await setup(t);
  db.respond = async () => ({ data: false, error: null });
  await ui.tap(await prepareUpdate(ui, "withdraw"));
  assert.match(ui.text(), /No perspective was available to withdraw/);
  assert.equal(ui.text().includes(UPDATE_FAILURE), false);
  assert.equal(db.writes.length, 1);
});

test("reopening through the existing focus lifecycle clears failure and revalidates without a write", async (t) => {
  let fail = true;
  const { db, ui } = await setup(t, (db) => {
    const original = db.read;
    db.read = (call) => call.table === "event_perspectives" && fail
      ? Promise.resolve({ data: null, error: backendError() }) : original(call);
  });
  unavailablePerspectives(ui); fail = false;
  await ui.blur(); await ui.focus();
  assert.match(ui.text(), /a perspective/); assert.match(ui.text(), /b perspective/);
  assert.ok(ui.find("Edit my perspective"));
  assert.equal(ui.text().includes(PERSPECTIVE_FAILURE), false);
  assert.equal(db.reads.length, 11); assert.equal(db.writes.length, 0);
});

for (const oldFailed of [false, true]) {
  test(`a late prior-load ${oldFailed ? "error" : "success"} cannot replace the current perspective phase`, async (t) => {
    const pending = deferred(); let first = true;
    const { db, ui } = await setup(t, (db) => {
      const original = db.read;
      db.read = (call) => {
        if (call.table !== "event_perspectives") return original(call);
        if (first) { first = false; return pending.promise; }
        return oldFailed ? original(call) : Promise.resolve({ data: [], error: backendError() });
      };
    });
    await ui.blur(); await ui.focus();
    pending.resolve(oldFailed ? { data: null, error: backendError() }
      : { data: [perspective("a", { perspective_text: "STALE_PERSPECTIVE_CANARY" })], error: null });
    await ui.flush();
    if (oldFailed) {
      assert.match(ui.text(), /a perspective/); assert.equal(ui.text().includes(PERSPECTIVE_FAILURE), false);
    } else unavailablePerspectives(ui);
    assert.doesNotMatch(ui.text(), /STALE_PERSPECTIVE_CANARY/); noBackendDetails(ui);
    assert.equal(db.writes.length, 0);
  });
}

for (const oldFailed of [false, true]) {
  test(`late Account A perspective ${oldFailed ? "failure" : "content"} cannot alter Account B`, async (t) => {
    const pending = deferred();
    const { db, ui } = await setup(t, (db) => {
      const original = db.read;
      db.read = (call) => call.table === "event_perspectives" && call.headers.Authorization === "Bearer a-token" ? pending.promise : original(call);
    });
    await ui.switchAccount("b");
    pending.resolve(oldFailed ? { data: null, error: backendError() }
      : { data: [perspective("a", { perspective_text: "STALE_A_PERSPECTIVE" })], error: null });
    await ui.flush();
    assert.match(ui.text(), /b perspective/); assert.ok(ui.find("Edit my perspective"));
    assert.equal(repairs(ui)[0].props.userId, "b");
    assert.equal(ui.text().includes(PERSPECTIVE_FAILURE), false);
    assert.doesNotMatch(ui.text(), /A PRIVATE NOTE|STALE_A_PERSPECTIVE/); noBackendDetails(ui);
    assert.equal(db.writes.length, 0);
  });
}

test("sign-out suppresses a late perspective error and clears protected content", async (t) => {
  const pending = deferred();
  const { ui } = await setup(t, (db) => {
    const original = db.read;
    db.read = (call) => call.table === "event_perspectives" ? pending.promise : original(call);
  });
  await ui.switchAccount(null); pending.resolve({ data: null, error: backendError() }); await ui.flush();
  assert.ok(ui.navigations.includes("/"));
  assert.doesNotMatch(ui.text(), /A PRIVATE NOTE|a perspective|b perspective/); noBackendDetails(ui);
  assert.equal(ui.text().includes(PERSPECTIVE_FAILURE), false); assert.equal(repairs(ui).length, 0);
});

const resource = (ui) => repairs(ui)[0].props.resource;
test('resource refresh preserves perspective draft, repair controller mount and pending confirmations', async t => {
  const { db, ui } = await setup(t);
  await ui.tap('Edit my perspective'); await change(ui,'Your perspective','Unsaved personal words');
  await ui.tap('Delete moment');
  const mounts=ui.mounts.get('EventRepairSection');
  await resource(ui).refresh(); await ui.flush();
  assert.equal(ui.find('Your perspective').props.value,'Unsaved personal words');
  assert.ok(ui.find('Yes, delete permanently'));
  assert.equal(ui.mounts.get('EventRepairSection'),mounts); assert.equal(db.writes.length,0);
});
for (const mode of ['hidden-parent','membership','deleted-parent']) test(`revalidation hides protected DOM for ${mode}`, async t => {
  const { db, ui } = await setup(t); const access=resource(ui); const old=ui.find('Delete moment').props.onPress;
  if(mode==='membership') db.memberships.delete('a');
  else if(mode==='deleted-parent') db.event=null;
  else { db.event.creator_id='b'; db.event.visibility='mine'; }
  assert.equal(await access.refresh(),false); await ui.flush();
  assert.match(ui.text(),/This moment is unavailable/);
  assert.doesNotMatch(ui.text(),/A PRIVATE NOTE|Our chosen topic|a perspective|b perspective|Communication/);
  assert.equal(resource(ui).visible,false); assert.equal(access.canDispatch(),false);
  old(); await ui.flush(); assert.equal(db.writes.length,0);
});
test('a parent visibility change between child reads rejects the whole mixed snapshot', async t => {
  const { db, ui }=await setup(t); const original=db.read;
  db.read=async call=> { const result=await original(call); if(call.table==='event_perspectives'){db.event.visibility='mine';db.event.shared_topic=null;} return result; };
  await resource(ui).refresh(); await ui.flush();
  assert.match(ui.text(),/couldn't verify access/); assert.doesNotMatch(ui.text(),/A PRIVATE NOTE|a perspective|b perspective/); assert.equal(resource(ui).visible,false); assert.equal(db.writes.length,0);
});
test('peer withdrawal is refreshed even when the parent event is unchanged', async t => {
  const { db, ui }=await setup(t); const parent=structuredClone(db.event); db.perspectives=db.perspectives.filter(row=>row.author_id==='a');
  await resource(ui).refresh(); await ui.flush(); assert.deepEqual(db.event,parent);
  assert.doesNotMatch(ui.text(),/b perspective/); assert.match(ui.text(),/No partner perspective is currently shared with you/); assert.equal(db.writes.length,0);
});
test('failed revalidation removes all private hosts but keeps the repair controller mounted', async t => {
  const { db, ui }=await setup(t); const mounts=ui.mounts.get('EventRepairSection');
  const original=db.read; db.read=call=>call.table==='event_repair_states'?Promise.reject(backendError()):original(call);
  await resource(ui).refresh(); await ui.flush();
  assert.equal(ui.mounts.get('EventRepairSection'),mounts); assert.equal(resource(ui).visible,false);
  assert.equal(heading(ui,'Communication'),undefined); unavailablePerspectives(ui); assert.equal(db.writes.length,0);
});
test('a consumed deletion confirmation stays consumed through later read-only recovery', async t => {
  const { db, ui }=await setup(t); await ui.tap('Delete moment'); const confirm=ui.find('Yes, delete permanently').props.onPress;
  db.respond=async()=>({data:null,error:backendError()}); await ui.tap('Yes, delete permanently');
  assert.equal(db.writes.length,1); await resource(ui).refresh(true); await ui.flush();
  assert.ok(ui.find('Delete moment').props.disabled); confirm(); await ui.flush(); assert.equal(db.writes.length,1); assert.deepEqual(ui.navigations,[]);
});
test('pending perspective acknowledgment survives a foreground-style invalidation', async t => {
  const { db, ui }=await setup(t); const pending=deferred(), original=db.respond;
  db.respond=call=>pending.promise.then(()=>original(call)); await ui.tap('Edit my perspective'); await change(ui,'Your perspective','Reviewed draft');
  const save=ui.find('Share my perspective').props.onPress; void save(); await ui.flush();
  const refresh=resource(ui).refresh(true); await ui.flush(); assert.equal(resource(ui).visible,false);
  pending.resolve(); await refresh; await ui.flush();
  assert.match(ui.text(),/Your perspective was shared/); assert.equal(db.writes.length,1); assert.match(ui.text(),/Reviewed draft/);
});

const report = (extra={})=>({event_id:'event-1',user_id:'a',repair_status:'open',what_helped:null,sharing_status:'private',status_origin:'explicit',report_version:7,...extra});
const nativeRadio = (ui,label)=>ui.nodes().find(n=>n.props.accessibilityRole==='radio' && n.props.accessibilityLabel===label);
async function choose(ui,label) { const node=nativeRadio(ui,label); assert.ok(node,`Radio ${label}`); node.props.onPress(); await ui.flush(); }
test('actual repair controller preserves drafts and share confirmation during unchanged resource refresh', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report()];},undefined,true);
  await choose(ui,'I feel reconnected'); await choose(ui,'Talking'); await ui.tap('Save & share with partner');
  assert.ok(ui.find('Confirm save & share')); const mounts=ui.mounts.get('EventRepairSection');
  await resource(ui).refresh(); await ui.flush();
  assert.equal(nativeRadio(ui,'I feel reconnected').props.accessibilityState.checked,true);
  assert.equal(nativeRadio(ui,'Talking').props.accessibilityState.checked,true);
  assert.ok(ui.find('Confirm save & share')); assert.equal(ui.mounts.get('EventRepairSection'),mounts); assert.equal(db.writes.length,0);
});
test('actual peer repair and perspective disappear on child withdrawal with unchanged parent', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report(),report({user_id:'b',repair_status:'reconnected',what_helped:'humour',sharing_status:'shared'})];},undefined,true);
  assert.match(ui.text(),/Humour/); db.repairs=db.repairs.filter(r=>r.user_id==='a'); db.perspectives=db.perspectives.filter(r=>r.author_id==='a');
  await resource(ui).refresh(); await ui.flush(); assert.doesNotMatch(ui.text(),/Humour|b perspective/); assert.equal(db.writes.length,0);
});
test('actual repair controls and protected accessibility names leave the tree after failure; retained save cannot dispatch', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report()];},undefined,true);
  await choose(ui,'A little better'); const save=ui.find('Save privately').props.onPress;
  const original=db.read; db.read=call=>call.table==='event_repair_states'?Promise.reject(backendError()):original(call);
  await resource(ui).refresh(); await ui.flush();
  assert.equal(ui.find('Save privately'),undefined); assert.equal(nativeRadio(ui,'A little better'),undefined);
  assert.doesNotMatch(ui.text(),/Saved for you|A PRIVATE NOTE|a perspective|b perspective/);
  void save(); await ui.flush(); assert.equal(db.writes.length,0);
});
test('actual unsaved repair choices cannot be silently rebased onto a newer own report', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report()];},undefined,true); await choose(ui,'I feel reconnected'); await choose(ui,'Talking');
  db.repairs=[report({report_version:8,repair_status:'partially_repaired'})]; await resource(ui).refresh(); await ui.flush();
  assert.match(ui.text(),/newer repair report exists/); assert.equal(nativeRadio(ui,'Talking').props.accessibilityState.checked,true);
  assert.ok(!ui.find('Save privately') || ui.find('Save privately').props.disabled); assert.equal(db.writes.length,0);
});
for(const acknowledged of [true,false]) test(`actual pending repair ${acknowledged?'acknowledgment':'unknown outcome'} survives hidden resource`, async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report()];},undefined,true);
  const pending=deferred(); db.respond=async call=>{assert.equal(call.name,'save_my_repair_state_checked');await pending.promise;
    if(!acknowledged) throw backendError(); db.repairs=[report({repair_status:call.args.p_repair_status,report_version:8})];return {data:8,error:null};};
  await choose(ui,'A little better'); void ui.find('Save privately').props.onPress(); await ui.flush();
  const refresh=resource(ui).refresh(true); await ui.flush(); assert.equal(ui.find('Save privately'),undefined);
  pending.resolve(); await refresh; await ui.flush();
  if(acknowledged) assert.match(ui.text(),/Saved privately/); else assert.match(ui.text(),/could not be confirmed/);
  assert.equal(db.writes.length,1); assert.equal(db.writes[0].args.p_expected_report_version,7);
});
test('combined repair save never dispatches sharing after access becomes unverified', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report()];},undefined,true); const pending=deferred();
  db.respond=async call=>{assert.equal(call.name,'save_my_repair_state_checked');await pending.promise;db.repairs=[report({repair_status:'reconnected',what_helped:'talking',report_version:8})];return {data:8,error:null};};
  await choose(ui,'I feel reconnected'); await choose(ui,'Talking'); await ui.tap('Save & share with partner');
  void ui.find('Confirm save & share').props.onPress(); await ui.flush(); const refresh=resource(ui).refresh(true); await ui.flush(); pending.resolve(); await refresh; await ui.flush();
  assert.equal(db.writes.length,1); assert.equal(db.writes[0].name,'save_my_repair_state_checked'); assert.doesNotMatch(ui.text(),/was saved and shared/);
});

test('AppState inactive removes protected hosts; active waits for a fresh full verification', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report()];},undefined,true);await choose(ui,'I feel reconnected');await choose(ui,'Talking');
  const reads=db.reads.length;await ui.appState('background');assert.equal(nativeRadio(ui,'Talking'),undefined);assert.doesNotMatch(ui.text(),/A PRIVATE NOTE|a perspective|b perspective/);assert.equal(db.reads.length,reads);
  const pending=deferred(),original=db.read;db.read=call=>call.table==='event_perspectives'?pending.promise:original(call);
  await ui.appState('active');assert.equal(nativeRadio(ui,'Talking'),undefined);assert.match(ui.text(),/Checking access/);
  pending.resolve({data:db.perspectives,error:null});await ui.flush();assert.equal(nativeRadio(ui,'Talking').props.accessibilityState.checked,true);assert.equal(db.writes.length,0);
});
test('actual withdrawal confirmation survives unchanged refresh, then remains consumed after unknown withdrawal', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report({sharing_status:'shared'})];},undefined,true);
  await ui.tap('Withdraw shared update');assert.ok(ui.find('Confirm withdrawal'));await resource(ui).refresh();await ui.flush();assert.ok(ui.find('Confirm withdrawal'));
  db.respond=async()=>{throw backendError();};await ui.tap('Confirm withdrawal');assert.equal(db.writes.length,1);
  await resource(ui).refresh();await ui.flush();assert.equal(ui.find('Confirm withdrawal'),undefined);assert.equal(ui.find('Withdraw shared update'),undefined);assert.equal(db.writes.length,1);
});
test('access invalidated during deletion preauthorization consumes consent without dispatch or false uncertainty', async t=>{
  const {db,ui}=await setup(t);await ui.tap('Delete moment');const confirm=ui.find('Yes, delete permanently').props.onPress;
  const pending=deferred(),original=db.getUser;let once=true;db.getUser=token=>once?(once=false,pending.promise):original(token);
  void confirm();await ui.flush();const read=resource(ui).refresh(true);await ui.flush();pending.resolve(await original('a-token'));await ui.flush();await read;
  assert.equal(db.writes.length,0);assert.match(ui.text(),/Deletion was not sent because access needs checking/);
  await resource(ui).refresh(true);await ui.flush();confirm();await ui.flush();assert.equal(db.writes.length,0);assert.equal(ui.find('Delete moment').props.disabled,true);
});
test('a checked withdrawal conflict retains its reviewed rejection during background recovery', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report({sharing_status:'shared'})];},undefined,true);
  db.respond=async()=>({data:null,error:{code:'P0001',message:'Repair update changed; reload before withdrawing'}});
  await ui.tap('Withdraw shared update');await ui.tap('Confirm withdrawal');
  assert.match(ui.text(),/Sharing was not withdrawn by this request/);assert.equal(db.writes.length,1);
  await resource(ui).refresh();await ui.flush();assert.match(ui.text(),/Sharing was not withdrawn by this request/);assert.equal(db.writes.length,1);
});
test('an untouched repair choice follows the latest authorized own report without inventing an edit', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report()];},undefined,true);
  db.repairs=[report({report_version:8,repair_status:'reconnected',what_helped:'space'})];
  await resource(ui).refresh();await ui.flush();assert.equal(nativeRadio(ui,'I feel reconnected').props.accessibilityState.checked,true);assert.equal(nativeRadio(ui,'Space').props.accessibilityState.checked,true);
  assert.equal(ui.find('Save privately'),undefined);assert.equal(db.writes.length,0);
});

// Stage 7B.1R — hidden receipts are retained, but never rendered before recovery.
for (const kind of ['private', 'share', 'withdraw', 'perspective', 'delete-unknown']) test(`7B.1R ${kind} feedback stays outside the hidden host/accessibility tree`, async t => {
  const {db,ui} = await setup(t, db => {db.repairs=[report({sharing_status:kind==='withdraw'?'shared':'private'})]}, undefined, true);
  let fail=false;const original=db.read;
  db.read=call=>fail&&call.table==='event_repair_states'?Promise.reject(backendError()):original(call);
  const originalWrite=db.respond;
  db.respond=async call=>{
    if(call.name==='save_my_repair_state_checked'){db.repairs=[report({repair_status:'reconnected',what_helped:'talking',report_version:8})];if(kind==='private')fail=true;return{data:8,error:null}}
    if(call.name==='share_my_repair_state'){db.repairs=[report({repair_status:'reconnected',what_helped:'talking',report_version:9,sharing_status:'shared'})];fail=true;return{data:true,error:null}}
    if(call.name==='withdraw_my_repair_state_checked'){db.repairs=[report({report_version:8})];fail=true;return{data:8,error:null}}
    if(call.name==='delete_relationship_event'){return{data:null,error:backendError()}}
    const result=await originalWrite(call);fail=true;return result;
  };
  if(kind==='perspective'){await ui.tap('Edit my perspective');await change(ui,'Your perspective','Deliberate words');await ui.tap('Share my perspective')}
  else if(kind==='delete-unknown'){await ui.tap('Delete moment');await ui.tap('Yes, delete permanently')}
  else if(kind==='withdraw'){await ui.tap('Withdraw shared update');await ui.tap('Confirm withdrawal')}
  else {await choose(ui,'I feel reconnected');await choose(ui,'Talking');if(kind==='share'){await ui.tap('Save & share with partner');await ui.tap('Confirm save & share')}else await ui.tap('Save privately')}
  assert.equal(resource(ui).visible,false);
  assert.doesNotMatch(ui.text(),/acknowledged|Saved privately|saved and shared|perspective was shared|couldn't confirm whether.*deleted|No deletion was retried|personal record remains/);
  assert.equal(ui.nodes().filter(n=>n.props.accessibilityRole==='radio').length,0);
  const count=db.writes.length;fail=false;await resource(ui).refresh(true);await ui.flush();assert.equal(db.writes.length,count);
  if(kind==='private')assert.match(ui.text(),/Saved privately/);
  if(kind==='share')assert.match(ui.text(),/saved and shared with your partner/);
  if(kind==='perspective')assert.match(ui.text(),/Your perspective was shared/);
  if(kind==='withdraw'){
    assert.match(ui.text(),/Your withdrawal request was acknowledged/);
    db.repairs=[report({report_version:9,sharing_status:'shared'})];await resource(ui).refresh();await ui.flush();
    assert.match(ui.text(),/Your withdrawal request was acknowledged/);assert.match(ui.text(),/Shared with your partner/);
    assert.doesNotMatch(ui.text(),/personal record remains|latest refresh found your update private/);assert.equal(db.writes.length,1);
  }
  if(kind==='delete-unknown'){assert.match(ui.text(),/couldn't confirm whether.*deleted/);assert.equal(ui.find('Delete moment').props.disabled,true)}
});
function accessClock(){let now=0,next=0;const tasks=new Map();return{now:()=>now,schedule(fn,delay){const id=++next;tasks.set(id,{at:now+Math.max(0,delay),fn});return()=>tasks.delete(id)},advance(ms){const end=now+ms;for(;;){const due=[...tasks].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;now=due[1].at;tasks.delete(due[0]);due[1].fn()}now=end}}}
test('periodic Event Detail verification preserves private reflections and independent repairs after account switch', async t => {
  const time = accessClock();
  const { db, ui } = await setup(t, db => {
    db.reflections.push({ event_id: 'event-1', author_id: 'b', note: 'B PRIVATE NOTE' });
    db.perspectives[0].perspective_text = 'A SHARED PERSPECTIVE';
    db.repairs = [
      report({ what_helped: 'humour' }),
      report({ user_id: 'b', repair_status: 'partially_repaired', what_helped: 'space' }),
    ];
  }, undefined, true, time);
  assert.match(ui.text(), /A PRIVATE NOTE/);
  assert.doesNotMatch(ui.text(), /B PRIVATE NOTE/);
  assert.deepEqual(resource(ui).rows.map(({ user_id }) => user_id), ['a']);

  await ui.switchAccount('b');
  assert.match(ui.text(), /A SHARED PERSPECTIVE/);
  const before = db.reads.length;
  db.reflections[0].note = 'A UPDATED PRIVATE NOTE';
  db.perspectives[0].sharing_status = 'suspended';
  time.advance(25000);
  await ui.flush();
  assert.match(ui.text(), /Our chosen topic/);
  assert.match(ui.text(), /B PRIVATE NOTE/);
  assert.match(ui.text(), /b perspective/);
  assert.doesNotMatch(ui.text(), /A (UPDATED )?PRIVATE NOTE|A SHARED PERSPECTIVE|What helped: Humour/);
  assert.deepEqual(resource(ui).rows.map(({ user_id, repair_status }) => [user_id, repair_status]), [['b', 'partially_repaired']]);
  const reads = db.reads.slice(before);
  assert.ok(reads.every(call => call.headers.Authorization === 'Bearer b-token'));
  assert.deepEqual(reads.find(call => call.table === 'event_private_reflections').filters,
    [['event_id', 'event-1'], ['author_id', 'b']]);
  assert.equal(db.channels.length, 0);
  assert.equal(db.writes.length, 0);
});
test('7B.1R expired lease hides a pending save until the full post-write snapshot is verified', async t=>{
  const time=accessClock();const {db,ui}=await setup(t,db=>{db.repairs=[report()]},undefined,true,time);const pending=deferred(),read=deferred();let holdReads=false;
  const original=db.read;db.read=call=>holdReads&&call.table==='event_perspectives'?read.promise:original(call);
  db.respond=async call=>{assert.equal(call.name,'save_my_repair_state_checked');await pending.promise;db.repairs=[report({repair_status:'reconnected',what_helped:'talking',report_version:8})];holdReads=true;return{data:8,error:null}};
  await choose(ui,'I feel reconnected');await choose(ui,'Talking');await ui.tap('Save & share with partner');void ui.find('Confirm save & share').props.onPress();await ui.flush();
  time.advance(30000);await ui.flush();assert.equal(resource(ui).visible,false);assert.doesNotMatch(ui.text(),/A PRIVATE NOTE|repair request|acknowledged|Our chosen topic/);
  pending.resolve();await ui.flush();assert.equal(resource(ui).visible,false);assert.doesNotMatch(ui.text(),/acknowledged|Saved privately|Sharing was not sent/);assert.equal(db.writes.length,1);
  holdReads=false;read.resolve({data:db.perspectives,error:null});await ui.flush();assert.equal(resource(ui).visible,true);assert.match(ui.text(),/Saved privately/);assert.match(ui.text(),/Sharing was not sent/);assert.equal(nativeRadio(ui,'Talking').props.accessibilityState.checked,true);assert.equal(db.writes.length,1);
});
test('7B.1R retained withdrawal consent cannot dispatch after uncertainty, cancellation or deliberate recovery', async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report({sharing_status:'shared'})]},undefined,true);await choose(ui,'I feel reconnected');await choose(ui,'Talking');
  await ui.tap('Withdraw shared update');const retained=ui.find('Confirm withdrawal').props.onPress;db.respond=async()=>{throw backendError()};retained();await ui.flush();await ui.appState('background');await ui.appState('active');
  retained();await ui.flush();assert.equal(db.writes.length,1);assert.equal(nativeRadio(ui,'Talking').props.accessibilityState.checked,true);
  ui.nodes().find(n=>n.type==='Pressable'&&text(n)==='Load newer update (replaces your choices)').props.onPress();await ui.flush();retained();await ui.flush();assert.equal(db.writes.length,1);
  await ui.tap('Withdraw shared update');const next=ui.find('Confirm withdrawal').props.onPress;await ui.tap('Cancel withdrawal');next();await ui.flush();assert.equal(db.writes.length,1);
  await ui.tap('Withdraw shared update');retained();next();await ui.flush();assert.equal(db.writes.length,1);await ui.tap('Confirm withdrawal');assert.equal(db.writes.length,2);
});

test('7B.1R withdrawal acknowledgment survives failed verification and recovery independently of hidden copy',async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report({sharing_status:'shared'})]},undefined,true);let fail=false;const original=db.read;
  db.read=call=>fail&&call.table==='event_repair_states'?Promise.reject(backendError()):original(call);
  db.respond=async call=>{assert.equal(call.name,'withdraw_my_repair_state_checked');db.repairs=[report({report_version:8})];fail=true;return{data:8,error:null}};
  await ui.tap('Withdraw shared update');const retained=ui.find('Confirm withdrawal').props.onPress;await ui.tap('Confirm withdrawal');
  fail=false;await resource(ui).refresh(true);await ui.flush();assert.match(ui.text(),/Your withdrawal request was acknowledged/);
  retained();await ui.flush();assert.equal(db.writes.length,1);assert.equal(ui.find('Confirm withdrawal'),undefined);
});

test('7B.1R a retained reload during pending withdrawal cannot clear uncertainty or replace choices',async t=>{
  const {db,ui}=await setup(t,db=>{db.repairs=[report({sharing_status:'shared'})]},undefined,true);
  const reload=ui.nodes().find(n=>n.type==='Pressable'&&text(n)==='Refresh updates').props.onPress;
  await choose(ui,'I feel reconnected');await choose(ui,'Talking');const pending=deferred();db.respond=async()=>{await pending.promise;throw backendError()};
  await ui.tap('Withdraw shared update');void ui.find('Confirm withdrawal').props.onPress();await ui.flush();reload();await ui.flush();pending.resolve();await ui.flush();
  assert.equal(db.writes.length,1);assert.equal(nativeRadio(ui,'Talking').props.accessibilityState.checked,true);
  assert.equal(ui.find('Withdraw shared update'),undefined);assert.match(ui.text(),/Withdrawal could not be confirmed/);
});
