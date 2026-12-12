import("node:http").then(({ createServer }) => {

function dateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function createStudyWeek() {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const monday = new Date(today);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const todayText = dateOnly(today);
  const dates = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + offset);
    const value = dateOnly(date);
    return {
      date: value,
      activities: value === todayText ? [
        { id: "agenda-available", title: "Lição disponível", detail: "Pratique perguntas", durationMinutes: 12, activityCode: "grammar-simple-past-01", status: "Available" },
        { id: "agenda-progress", title: "Leitura em andamento", detail: "Continue o texto", durationMinutes: 15, activityCode: "reading-park-01", status: "InProgress" },
        { id: "agenda-completed", title: "Escuta concluída", detail: "Revise a conversa", durationMinutes: 10, activityCode: "listening-coffee-01", status: "Completed" },
        { id: "agenda-pending", title: "Vocabulário pendente", detail: "Revisão futura", durationMinutes: 8, activityCode: "vocabulary-travel-01", status: "Pending" },
      ] : [],
    };
  });

  return { today: todayText, days: dates };
}

let language = process.env.ECHOA_TEST_UI_LANGUAGE === "en-US" ? "en-US" : "pt-BR";
const dashboard = {
  isDemo: false,
  learner: { displayName: "Alex", preferredUiLanguage: language, learningLanguage: "en" },
  planDate: "2026-12-12",
  fluencyScore: 5.1,
  fluencyConfidence: 0.42,
  fluencyUpdatedAt: "2026-12-12T10:00:00Z",
  totalXp: 3420,
  gameLevel: 14,
  streakDays: 12,
  competencies: [
    { skill: "Listening", value: 6.4, confidence: 0.55 },
    { skill: "Speaking", value: 5.2, confidence: 0.55 },
    { skill: "Reading", value: 6.3, confidence: 0.55 },
    { skill: "Writing", value: 5.1, confidence: 0.55 },
    { skill: "Grammar", value: 5.5, confidence: 0.55 },
    { skill: "Vocabulary", value: 6.1, confidence: 0.55 },
  ],
  dailyPlan: [
    { id: "locale-next", position: 0, title: "Conversação", detail: "Simple Past", activityCode: "grammar-simple-past-01", durationMinutes: 10, status: "Available", startedAt: null, completedAt: null },
    { id: "locale-vocab", position: 1, title: "Vocabulário", detail: "Revisão", activityCode: "vocabulary-travel-01", durationMinutes: 10, status: "Pending", startedAt: null, completedAt: null },
  ],
};

const server = createServer(async (request, response) => {
  if (request.method === "POST" && request.url === "/__test/reset-language") {
    language = process.env.ECHOA_TEST_UI_LANGUAGE === "en-US" ? "en-US" : "pt-BR";
    response.writeHead(204, { "cache-control": "no-store" });
    response.end();
    return;
  }

  if (request.method === "GET" && request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: "fixture" }));
    return;
  }

  if (request.method === "GET" && request.url === "/api/v1/study-plan/week") {
    if (!request.headers.cookie?.split(";").some(cookie => cookie.trim() === "echoa.auth=agenda-synthetic-session")) {
      response.writeHead(401, { "cache-control": "private, no-store" });
      response.end();
      return;
    }

    response.writeHead(200, {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    });
    response.end(JSON.stringify(createStudyWeek()));
    return;
  }

  if (request.method === "GET" && request.url === "/api/v1/me") {
    if (!request.headers.cookie?.split(";").some(cookie => cookie.trim() === "echoa.auth=agenda-synthetic-session")) {
      response.writeHead(401, { "cache-control": "private, no-store" });
      response.end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json", "cache-control": "private, no-store" });
    response.end(JSON.stringify({ id: "synthetic-learner", displayName: "Alex", preferredUiLanguage: language, learningLanguage: "en" }));
    return;
  }

  if (request.method === "GET" && request.url === "/api/v1/auth/csrf") {
    response.writeHead(200, {
      "content-type": "application/json",
      "cache-control": "private, no-store",
      "set-cookie": "echoa.csrf=locale-fixture-token; Path=/; SameSite=Strict",
    });
    response.end(JSON.stringify({ requestToken: "locale-fixture-token" }));
    return;
  }

  if (request.method === "PATCH" && request.url === "/api/v1/me") {
    if (!request.headers.cookie?.split(";").some(cookie => cookie.trim() === "echoa.auth=agenda-synthetic-session")
      || request.headers["x-csrf-token"] !== "locale-fixture-token") {
      response.writeHead(400, { "cache-control": "private, no-store" });
      response.end();
      return;
    }
    let body = "";
    for await (const chunk of request) body += chunk;
    const update = JSON.parse(body);
    if (update.preferredUiLanguage === "pt-BR" || update.preferredUiLanguage === "en-US") {
      language = update.preferredUiLanguage;
    }
    response.writeHead(200, { "content-type": "application/json", "cache-control": "private, no-store" });
    response.end(JSON.stringify({ displayName: update.displayName, preferredUiLanguage: language, learningLanguage: "en" }));
    return;
  }

  if (request.method === "GET" && request.url === "/api/v1/dashboard") {
    if (!request.headers.cookie?.split(";").some(cookie => cookie.trim() === "echoa.auth=agenda-synthetic-session")) {
      response.writeHead(401, { "cache-control": "private, no-store" });
      response.end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json", "cache-control": "private, no-store" });
    response.end(JSON.stringify(dashboard));
    return;
  }

  response.writeHead(404);
  response.end();
});

server.listen(5069, "127.0.0.1");
});
