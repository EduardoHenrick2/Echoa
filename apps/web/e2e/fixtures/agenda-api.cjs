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

const server = createServer((request, response) => {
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

  response.writeHead(404);
  response.end();
});

server.listen(5069, "127.0.0.1");
});
