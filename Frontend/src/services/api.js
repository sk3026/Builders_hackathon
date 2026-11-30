const API_BASE = "http://localhost:5000/api";

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof payload === "object" && payload !== null
        ? payload.detail ?? payload.message
        : payload;
    throw new Error(message || `Request failed (${response.status})`);
  }

  return payload;
}

export function loginUser(email, role, password) {
  return request(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      role,
      ...(password ? { password } : {}),
    }),
  });
}

export function submitApplication(formData) {
  return request(`${API_BASE}/applications`, {
    method: "POST",
    body: formData,
  });
}

export function streamReActProgress(
  applicationId,
  { onStep, onComplete, onError },
) {
  const source = new EventSource(
    `${API_BASE}/applications/${encodeURIComponent(applicationId)}/stream`,
  );
  let closed = false;

  const close = () => {
    if (!closed) {
      closed = true;
      source.close();
    }
  };

  const handleData = (event, callback) => {
    if (closed) return;

    try {
      callback(JSON.parse(event.data));
    } catch (error) {
      close();
      onError(
        error instanceof SyntaxError
          ? new Error("The verification stream returned invalid data.")
          : error,
      );
    }
  };

  source.addEventListener("step", (event) => {
    handleData(event, onStep);
  });

  source.addEventListener("complete", (event) => {
    handleData(event, (data) => {
      close();
      onComplete(data);
    });
  });

  source.addEventListener("error", (event) => {
    if (event.data) {
      handleData(event, (data) => {
        close();
        onError(data);
      });
      return;
    }

    close();
    onError(new Error("The verification stream disconnected."));
  });

  return close;
}

export function fetchApplications() {
  return request(`${API_BASE}/applications`);
}

export function submitDecision(applicationId, decision, finalMessage) {
  return request(
    `${API_BASE}/applications/${encodeURIComponent(applicationId)}/decision`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, finalMessage }),
    },
  );
}
