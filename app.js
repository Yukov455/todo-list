(() => {
  const STORAGE_KEY = "todo-list:v1";

  /**
   * @typedef {{
   *   id: string,
   *   text: string,
   *   done: boolean,
   *   createdAt: number,
   *   deletedAt: number | null
   * }} Todo
   */

  const form = document.getElementById("todo-form");
  const input = document.getElementById("todo-input");
  const list = document.getElementById("todo-list");
  const emptyState = document.getElementById("empty-state");
  const countEl = document.getElementById("todo-count");
  const filterButtons = Array.from(document.querySelectorAll(".filter"));

  /** @type {Todo[]} */
  let todos = loadTodos();
  /** @type {"all" | "active" | "done" | "deleted"} */
  let filter = "all";

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }

    todos = [
      {
        id: crypto.randomUUID(),
        text,
        done: false,
        createdAt: Date.now(),
        deletedAt: null,
      },
      ...todos,
    ];
    persistAndRender();
    input.value = "";
    input.focus();
  });

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      filter = /** @type {"all" | "active" | "done" | "deleted"} */ (
        button.dataset.filter
      );
      filterButtons.forEach((item) => {
        item.classList.toggle("is-active", item === button);
      });
      render();
    });
  });

  list.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== "checkbox") {
      return;
    }
    const id = target.closest(".todo-item")?.dataset.id;
    if (!id) return;

    const current = todos.find((todo) => todo.id === id);
    if (!current || current.deletedAt !== null) return;

    todos = todos.map((todo) =>
      todo.id === id ? { ...todo, done: target.checked } : todo
    );
    persistAndRender();
  });

  list.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const actionButton = target.closest("[data-action]");
    if (!(actionButton instanceof HTMLButtonElement)) return;

    const item = actionButton.closest(".todo-item");
    const id = item?.dataset.id;
    const action = actionButton.dataset.action;
    if (!id || !item || !action) return;

    if (action === "delete") {
      item.classList.add("is-leaving");
      window.setTimeout(() => {
        todos = todos.map((todo) =>
          todo.id === id ? { ...todo, deletedAt: Date.now() } : todo
        );
        persistAndRender();
      }, 170);
      return;
    }

    if (action === "restore") {
      todos = todos.map((todo) =>
        todo.id === id ? { ...todo, deletedAt: null } : todo
      );
      persistAndRender();
      return;
    }

    if (action === "purge") {
      item.classList.add("is-leaving");
      window.setTimeout(() => {
        todos = todos.filter((todo) => todo.id !== id);
        persistAndRender();
      }, 170);
    }
  });

  function persistAndRender() {
    saveTodos(todos);
    render();
  }

  function render() {
    const visible = todos.filter((todo) => matchesFilter(todo, filter));
    const activeCount = todos.filter(
      (todo) => todo.deletedAt === null && !todo.done
    ).length;

    countEl.textContent = `Активных: ${activeCount}`;
    emptyState.textContent = emptyMessage(filter);
    emptyState.hidden = visible.length > 0;

    list.replaceChildren(...visible.map((todo) => createTodoElement(todo)));
  }

  /**
   * @param {Todo} todo
   * @param {"all" | "active" | "done" | "deleted"} currentFilter
   */
  function matchesFilter(todo, currentFilter) {
    const isDeleted = todo.deletedAt !== null;
    if (currentFilter === "deleted") return isDeleted;
    if (isDeleted) return false;
    if (currentFilter === "active") return !todo.done;
    if (currentFilter === "done") return todo.done;
    return true;
  }

  /** @param {"all" | "active" | "done" | "deleted"} currentFilter */
  function emptyMessage(currentFilter) {
    if (currentFilter === "deleted") return "Удалённых задач нет";
    if (currentFilter === "active") return "Нет активных задач";
    if (currentFilter === "done") return "Нет выполненных задач";
    return "Пока пусто — добавьте первую задачу";
  }

  /**
   * @param {Todo} todo
   * @returns {HTMLLIElement}
   */
  function createTodoElement(todo) {
    const isDeleted = todo.deletedAt !== null;
    const li = document.createElement("li");
    li.className = `todo-item${todo.done ? " is-done" : ""}${
      isDeleted ? " is-deleted" : ""
    }`;
    li.dataset.id = todo.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-item__check";
    checkbox.checked = todo.done;
    checkbox.disabled = isDeleted;
    checkbox.setAttribute("aria-label", `Отметить: ${todo.text}`);

    const text = document.createElement("p");
    text.className = "todo-item__text";
    text.textContent = todo.text;

    const actions = document.createElement("div");
    actions.className = "todo-item__actions";

    if (isDeleted) {
      const restore = document.createElement("button");
      restore.type = "button";
      restore.className = "todo-item__restore";
      restore.dataset.action = "restore";
      restore.setAttribute("aria-label", `Восстановить: ${todo.text}`);
      restore.textContent = "Восстановить";

      const purge = document.createElement("button");
      purge.type = "button";
      purge.className = "todo-item__delete";
      purge.dataset.action = "purge";
      purge.setAttribute("aria-label", `Удалить навсегда: ${todo.text}`);
      purge.textContent = "Навсегда";

      actions.append(restore, purge);
    } else {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "todo-item__delete";
      remove.dataset.action = "delete";
      remove.setAttribute("aria-label", `Удалить: ${todo.text}`);
      remove.textContent = "Удалить";
      actions.append(remove);
    }

    li.append(checkbox, text, actions);
    return li;
  }

  /** @returns {Todo[]} */
  function loadTodos() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.text === "string" &&
            typeof item.done === "boolean" &&
            typeof item.createdAt === "number"
        )
        .map((item) => ({
          id: item.id,
          text: item.text,
          done: item.done,
          createdAt: item.createdAt,
          deletedAt:
            typeof item.deletedAt === "number" ? item.deletedAt : null,
        }));
    } catch {
      return [];
    }
  }

  /** @param {Todo[]} next */
  function saveTodos(next) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn("Не удалось сохранить задачи в localStorage", error);
    }
  }

  render();
})();
