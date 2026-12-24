const parseCookies = (cookieHeader = "") => {
    const cookies = {};
    for (const part of cookieHeader.split(";")) {
        const [rawKey, ...rawValue] = part.trim().split("=");
        if (!rawKey) continue;
        cookies[rawKey] = decodeURIComponent(rawValue.join("="));
    }
    return cookies;
};

const getCookieValue = (cookieHeader = "", name) => {
    const cookies = parseCookies(cookieHeader);
    return cookies[name] ?? null;
};

export { parseCookies, getCookieValue };
