const QUOTE_API = "https://dummyjson.com/quotes/random";
const JOKE_API_RU = "https://v2.jokeapi.dev/joke/Any?safe-mode&lang=ru";
const JOKE_API_EN = "https://v2.jokeapi.dev/joke/Any?safe-mode&lang=en";

const quoteTab = document.querySelector("#quoteTab");
const jokeTab = document.querySelector("#jokeTab");
const quotesNav = document.querySelector("#quotesNav");
const jokesNav = document.querySelector("#jokesNav");
const savedNav = document.querySelector("#savedNav");
const newButton = document.querySelector("#newButton");
const copyButton = document.querySelector("#copyButton");
const saveButton = document.querySelector("#saveButton");
const contentEyebrow = document.querySelector("#contentEyebrow");
const contentText = document.querySelector("#contentText");
const contentAuthor = document.querySelector("#contentAuthor");
const categoryChip = document.querySelector("#categoryChip");
const formMessage = document.querySelector("#formMessage");
const savedPanel = document.querySelector("#savedPanel");
const savedList = document.querySelector("#savedList");
const savedEmpty = document.querySelector("#savedEmpty");
const savedCount = document.querySelector("#savedCount");

let currentMode = "quote";
let currentItem = null;
let savedItems = readSavedItems();
let lastQuoteId = null;
let lastJokeId = null;
let activeRequest = 0;

function readSavedItems() {
    try {
        const saved = JSON.parse(localStorage.getItem("littleSparkSaved") || "[]");
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function updateSavedCount() {
    savedCount.textContent = savedItems.length;
}

function showMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.classList.toggle("error", isError);
}

function isSaved(item) {
    return savedItems.some(function (saved) {
        return saved.id === item.id && saved.mode === item.mode;
    });
}

function showItem(item) {
    currentItem = item;
    contentText.textContent = item.text;
    contentAuthor.textContent = item.author ? `— ${item.author}` : "";
    categoryChip.textContent = item.category || "Разное";
    contentEyebrow.textContent = currentMode === "quote"
        ? "НЕМНОГО ВДОХНОВЕНИЯ"
        : "ВРЕМЯ УЛЫБНУТЬСЯ";

    newButton.innerHTML = currentMode === "quote"
        ? 'Новая цитата <span>✦</span>'
        : 'Новая шутка <span>☺</span>';

    copyButton.textContent = "▢ Скопировать";
    saveButton.textContent = isSaved(item) ? "♥" : "♡";
    saveButton.classList.toggle("saved", isSaved(item));
}

async function fetchWithTimeout(url, timeout = 12000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(function () {
        controller.abort();
    }, timeout);

    try {
        const response = await fetch(url, {
            signal: controller.signal,
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Сервис временно недоступен.");
        }

        return await response.json();
    } finally {
        clearTimeout(timeoutId);
    }
}

async function getQuote() {
    const data = await fetchWithTimeout(QUOTE_API);

    if (!data.quote || !data.author) {
        throw new Error("Не удалось получить цитату.");
    }

    if (data.id === lastQuoteId) {
        return getQuote();
    }

    lastQuoteId = data.id;

    return {
        id: `quote-${data.id}`,
        mode: "quote",
        text: data.quote,
        author: data.author,
        category: "Вдохновение"
    };
}

async function getJoke() {
    let data;
    let jokeLanguage = "ru";

    try {
        data = await fetchWithTimeout(JOKE_API_RU);

        if (data.error) {
            throw new Error(data.message || "Русские шутки сейчас недоступны.");
        }
    } catch {
        jokeLanguage = "en";
        data = await fetchWithTimeout(JOKE_API_EN);
    }

    if (data.error) {
        throw new Error(data.message || "Не удалось получить шутку.");
    }

    let text = "";

    if (data.type === "single" && data.joke) {
        text = data.joke;
    } else if (data.setup && data.delivery) {
        text = `${data.setup}\n\n${data.delivery}`;
    }

    if (!text) {
        throw new Error("Сервис вернул пустую шутку.");
    }

    if (data.id === lastJokeId) {
        return getJoke();
    }

    lastJokeId = data.id;

    return {
        id: `joke-${data.id}`,
        mode: "joke",
        text: text,
        author: "",
        category: jokeLanguage === "ru" ? "Анекдот" : "Анекдот · EN"
    };
}

async function loadContent() {
    const thisRequest = ++activeRequest;

    newButton.disabled = true;
    newButton.classList.add("loading");
    showMessage(currentMode === "quote"
        ? "Ищем для тебя новую цитату…"
        : "Подбираем новую шутку…");

    try {
        const item = currentMode === "quote"
            ? await getQuote()
            : await getJoke();

        if (thisRequest !== activeRequest) {
            return;
        }

        showItem(item);
        showMessage("Готово! Нажми ещё раз, чтобы увидеть другой вариант.");
    } catch (error) {
        if (thisRequest !== activeRequest) {
            return;
        }

        showMessage(
            error.name === "AbortError"
                ? "Ответ задерживается. Попробуй ещё раз."
                : error.message || "Не получилось загрузить запись. Проверь интернет.",
            true
        );
    } finally {
        if (thisRequest === activeRequest) {
            newButton.disabled = false;
            newButton.classList.remove("loading");
        }
    }
}

function setMode(mode) {
    currentMode = mode;

    quoteTab.classList.toggle("active", mode === "quote");
    jokeTab.classList.toggle("active", mode === "joke");
    quotesNav.classList.toggle("active", mode === "quote");
    jokesNav.classList.toggle("active", mode === "joke");

    savedPanel.hidden = true;
    savedNav.classList.remove("active");

    loadContent();
}

function renderSavedItems() {
    savedList.innerHTML = "";

    savedItems.forEach(function (item) {
        const li = document.createElement("li");
        const label = item.mode === "quote" ? "Цитата" : "Шутка";
        li.textContent = `${label}: ${item.text}`;
        savedList.appendChild(li);
    });

    savedEmpty.hidden = savedItems.length > 0;
    updateSavedCount();
}

quoteTab.addEventListener("click", function () {
    setMode("quote");
});

jokeTab.addEventListener("click", function () {
    setMode("joke");
});

quotesNav.addEventListener("click", function () {
    setMode("quote");
});

jokesNav.addEventListener("click", function () {
    setMode("joke");
});

newButton.addEventListener("click", loadContent);

copyButton.addEventListener("click", async function () {
    if (!currentItem) {
        return;
    }

    try {
        await navigator.clipboard.writeText(currentItem.text);
        showMessage("Скопировано! Можно отправить друзьям.");
    } catch {
        showMessage("Не удалось скопировать текст в этом браузере.", true);
    }
});

saveButton.addEventListener("click", function () {
    if (!currentItem) {
        return;
    }

    if (isSaved(currentItem)) {
        savedItems = savedItems.filter(function (item) {
            return !(item.id === currentItem.id && item.mode === currentItem.mode);
        });

        showMessage("Удалено из избранного.");
    } else {
        savedItems.push(currentItem);
        showMessage("Добавлено в избранное.");
    }

    localStorage.setItem("littleSparkSaved", JSON.stringify(savedItems));
    saveButton.textContent = isSaved(currentItem) ? "♥" : "♡";
    saveButton.classList.toggle("saved", isSaved(currentItem));
    renderSavedItems();
});

savedNav.addEventListener("click", function () {
    savedPanel.hidden = !savedPanel.hidden;
    savedNav.classList.toggle("active", !savedPanel.hidden);
    renderSavedItems();
});

renderSavedItems();
loadContent();
