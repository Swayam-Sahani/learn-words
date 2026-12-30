// Paste into Extensions → Apps Script in the vocabulary Google Sheet.
// Replace API_TOKEN with a long random value, then deploy as a Web app that
// executes as you. Keep the deployment URL and token in server-side env vars.
const SPREADSHEET_ID = "1AhrQTkYpjUI2ocBYp6roKPzb6mXW5R43kzHdCegcZpI";
const SHEET_GID = 335883043;
const API_TOKEN = "REPLACE_WITH_A_LONG_RANDOM_SECRET";

function doPost(e) {
  try {
    const request = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (request.token !== API_TOKEN) return json({ error: "Unauthorized" });
    if (request.action === "listGoals") return listGoals(request.ownerId);
    if (request.action === "addGoal") return addGoal(request.ownerId, request.goal);
    if (request.action === "deleteGoal") return deleteGoal(request.ownerId, request.id);
    if (!Array.isArray(request.updates)) return json({ error: "Missing updates" });
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheets().find((tab) => tab.getSheetId() === SHEET_GID);
    if (!sheet) return json({ error: "Vocabulary tab not found" });
    const statusColumn = 8;
    if (sheet.getRange(1, statusColumn).getValue() !== "Status") sheet.getRange(1, statusColumn).setValue("Status");
    request.updates.forEach((update) => {
      const row = Number(update.rowNumber);
      if (!Number.isInteger(row) || row < 2 || row > sheet.getLastRow()) throw new Error("Invalid row number");
      const existing = sheet.getRange(row, 2, 1, 7).getValues()[0]; // B:H: meaning, five examples, status
      const phrases = Array.isArray(update.sentences) ? update.sentences.slice(0, 5) : existing.slice(1, 6);
      sheet.getRange(row, 2, 1, 7).setValues([[
        update.meaning == null ? existing[0] : String(update.meaning),
        ...Array.from({ length: 5 }, (_, i) => phrases[i] || ""),
        update.done == null ? existing[6] : (update.done ? "Done" : "Learning"),
      ]]);
    });
    return json({ ok: true, updated: request.updates.length });
  } catch (error) {
    return json({ error: error && error.message ? error.message : String(error) });
  }
}

function goalSheet() {
  const book = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = book.getSheetByName("Goal Tasks");
  if (!sheet) {
    sheet = book.insertSheet("Goal Tasks");
    sheet.appendRow(["Owner ID", "Goal ID", "Task", "Created At"]);
  }
  return sheet;
}

function validOwner(ownerId) {
  return typeof ownerId === "string" && /^[a-f0-9-]{36}$/i.test(ownerId);
}

function listGoals(ownerId) {
  if (!validOwner(ownerId)) return json({ error: "Invalid goal owner" });
  const sheet = goalSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return json({ goals: [] });
  const rows = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const goals = rows
    .filter((row) => String(row[0]) === ownerId)
    .map((row) => ({ id: String(row[1]), text: String(row[2]) }));
  return json({ goals: goals });
}

function addGoal(ownerId, goal) {
  if (!validOwner(ownerId) || !goal || typeof goal.id !== "string" || !/^[a-f0-9-]{36}$/i.test(goal.id)) return json({ error: "Invalid goal" });
  const text = String(goal.text || "").trim();
  if (!text || text.length > 64) return json({ error: "Goal must be between 1 and 64 characters" });
  goalSheet().appendRow([ownerId, goal.id, text, new Date()]);
  return json({ ok: true });
}

function deleteGoal(ownerId, goalId) {
  if (!validOwner(ownerId) || typeof goalId !== "string" || !/^[a-f0-9-]{36}$/i.test(goalId)) return json({ error: "Invalid goal" });
  const sheet = goalSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return json({ ok: true });
  const rows = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    if (String(rows[index][0]) === ownerId && String(rows[index][1]) === goalId) sheet.deleteRow(index + 2);
  }
  return json({ ok: true });
}

function json(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
