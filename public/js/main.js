"use strict";

(function () {
  let csrfToken = "";

  async function refreshCsrfToken() {
    try {
      const res = await fetch("/api/csrf-token", {
        credentials: "same-origin",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data.csrfToken === "string") {
        csrfToken = data.csrfToken;
      }
    } catch (_) {
      // Обработается при отправке
    }
  }

  function formatPhone(value) {
    let digits = value.replace(/\D/g, "");
    if (!digits) return "";
    if (digits[0] === "8") digits = "7" + digits.slice(1);
    if (digits[0] !== "7") digits = "7" + digits;
    digits = digits.slice(0, 11);

    let formatted = "+7";
    if (digits.length > 1) formatted += " (" + digits.slice(1, 4);
    if (digits.length >= 5) formatted += ") " + digits.slice(4, 7);
    if (digits.length >= 8) formatted += "-" + digits.slice(7, 9);
    if (digits.length >= 10) formatted += "-" + digits.slice(9, 11);
    return formatted;
  }

  async function postLead(payload) {
    if (!csrfToken) {
      await refreshCsrfToken();
    }
    const response = await fetch("/api/lead", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    return { ok: response.ok, result };
  }

  /* ======================== МОДАЛЬНАЯ ФОРМА ======================== */
  const modal = document.getElementById("leadModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const closeSuccessBtn = document.getElementById("closeSuccessBtn");
  const modalTitle = document.getElementById("modalTitle");
  const modalSubtitle = document.getElementById("modalSubtitle");
  const leadSourceInput = document.getElementById("leadSource");
  const leadCommentInput = document.getElementById("leadComment");
  const leadForm = document.getElementById("leadForm");
  const formContainer = document.getElementById("leadFormContainer");
  const successContainer = document.getElementById("leadSuccessContainer");
  const submitBtn = document.getElementById("submitLeadBtn");
  const formAlert = document.getElementById("formAlert");
  const phoneInput = document.getElementById("leadPhone");
  const nameInput = document.getElementById("leadName");
  const consentInput = document.getElementById("leadConsent");

  const MODAL_PRESETS = {
    callback: {
      title: "Заказать обратный звонок",
      subtitle:
        "Менеджер отдела продаж перезвонит в течение 15 минут и ответит на все вопросы по проекту.",
      cta: "Заказать звонок",
    },
    catalog_pdf: {
      title: "Получить каталог с ценами (PDF)",
      subtitle:
        "Отправим актуальные планировки, цены и доступные ипотечные программы на ваш номер.",
      cta: "Получить каталог PDF",
    },
    layout_price: {
      title: "Узнать точную цену планировки",
      subtitle:
        "Направим актуальную стоимость с учётом этажа, вида из окон и доступных скидок.",
      cta: "Запросить расчёт цены",
    },
    location_tour: {
      title: "Записаться на визит в офис продаж",
      subtitle:
        "Отправим точную схему проезда, забронируем парковочное место и подготовим показ макета квартала.",
      cta: "Записаться на визит",
    },
    mortgage_calc: {
      title: "Персональный график платежей",
      subtitle:
        "Ипотечный специалист подготовит расчёт по 12 банкам-партнёрам и подскажет, как снизить ежемесячный платёж.",
      cta: "Получить график платежей",
    },
  };

  function clearModalErrors() {
    ["nameError", "phoneError", "consentError"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = "";
        el.classList.add("hidden");
      }
    });
    formAlert.textContent = "";
    formAlert.classList.add("hidden");
  }

  function showError(id, message) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message;
    el.classList.remove("hidden");
  }

  function openModal(sourceKey, layoutLabel) {
    const preset = MODAL_PRESETS[sourceKey] || MODAL_PRESETS.callback;
    leadSourceInput.value = sourceKey in MODAL_PRESETS ? sourceKey : "callback";
    leadCommentInput.value = layoutLabel || "";
    modalTitle.textContent = preset.title;
    modalSubtitle.textContent = layoutLabel
      ? `Выбранный лот: ${layoutLabel}. ${preset.subtitle}`
      : preset.subtitle;
    submitBtn.textContent = preset.cta;

    clearModalErrors();
    formContainer.classList.remove("hidden");
    successContainer.classList.add("hidden");
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    document.body.classList.add("overflow-hidden");
    nameInput.focus();
  }

  function closeModal() {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    document.body.classList.remove("overflow-hidden");
  }

  phoneInput.addEventListener("input", () => {
    phoneInput.value = formatPhone(phoneInput.value);
  });

  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openModal(
        btn.getAttribute("data-open-modal") || "callback",
        btn.getAttribute("data-layout-label") || "",
      );
    });
  });

  closeModalBtn.addEventListener("click", closeModal);
  closeSuccessBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) {
      closeModal();
    }
  });

  leadForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearModalErrors();

    const payload = {
      name: nameInput.value.trim(),
      phone: phoneInput.value.trim(),
      source: leadSourceInput.value,
      comment: leadCommentInput.value.trim(),
      consent: consentInput.checked,
      website: document.getElementById("website").value,
    };

    let hasClientError = false;
    if (payload.name.length < 2) {
      showError("nameError", "Введите ваше имя (минимум 2 символа).");
      hasClientError = true;
    }
    if (payload.phone.replace(/\D/g, "").length < 10) {
      showError("phoneError", "Введите корректный номер телефона.");
      hasClientError = true;
    }
    if (!payload.consent) {
      showError("consentError", "Необходимо согласие на обработку данных.");
      hasClientError = true;
    }
    if (hasClientError) return;

    submitBtn.disabled = true;
    const prevLabel = submitBtn.textContent;
    submitBtn.textContent = "Отправка...";

    try {
      const { ok, result } = await postLead(payload);
      if (!ok) {
        if (result && result.errors) {
          if (result.errors.name) showError("nameError", result.errors.name);
          if (result.errors.phone) showError("phoneError", result.errors.phone);
          if (result.errors.consent)
            showError("consentError", result.errors.consent);
        }
        formAlert.textContent =
          (result && result.message) || "Ошибка отправки формы.";
        formAlert.classList.remove("hidden");
        return;
      }

      leadForm.reset();
      formContainer.classList.add("hidden");
      successContainer.classList.remove("hidden");
    } catch (_) {
      formAlert.textContent =
        "Нет соединения с сервером. Проверьте интернет и попробуйте снова.";
      formAlert.classList.remove("hidden");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = prevLabel;
    }
  });

  /* ======================== СЕКЦИЯ 3: КВИЗ-ФОРМА ======================== */
  const TOTAL_STEPS = 5;
  let currentStep = 1;
  const quizAnswers = {
    rooms: "",
    budget: "",
    payment: "",
    priorities: [],
    timeline: "",
  };
  let selectedChannel = "Telegram";

  const PROGRESS_CLASSES = ["w-1/5", "w-2/5", "w-3/5", "w-4/5", "w-full"];
  const LOT_COUNTS = [64, 38, 22, 14, 9, 7];

  const quizProgressBar = document.getElementById("quizProgressBar");
  const quizStepCounter = document.getElementById("quizStepCounter");
  const quizHint = document.getElementById("quizHint");
  const quizStepError = document.getElementById("quizStepError");
  const quizPrevBtn = document.getElementById("quizPrevBtn");
  const quizNextBtn = document.getElementById("quizNextBtn");
  const quizStepsArea = document.getElementById("quizStepsArea");
  const quizFinalArea = document.getElementById("quizFinalArea");
  const quizSuccessArea = document.getElementById("quizSuccessArea");
  const quizLotCounter = document.getElementById("quizLotCounter");
  const quizFinalCount = document.getElementById("quizFinalCount");
  const quizPhoneInput = document.getElementById("quizPhone");
  const quizConsentInput = document.getElementById("quizConsent");
  const quizLeadForm = document.getElementById("quizLeadForm");
  const quizSubmitBtn = document.getElementById("quizSubmitBtn");
  const quizFormAlert = document.getElementById("quizFormAlert");
  const quizBackToStepsBtn = document.getElementById("quizBackToStepsBtn");
  const quizRestartBtn = document.getElementById("quizRestartBtn");

  function setProgressWidth(stepIndex) {
    PROGRESS_CLASSES.forEach((cls) => quizProgressBar.classList.remove(cls));
    const safeIdx = Math.min(Math.max(stepIndex, 1), TOTAL_STEPS) - 1;
    quizProgressBar.classList.add(PROGRESS_CLASSES[safeIdx]);
  }

  function renderQuizStep() {
    document.querySelectorAll("[data-quiz-step]").forEach((el) => {
      const stepNum = Number(el.getAttribute("data-quiz-step"));
      el.classList.toggle("hidden", stepNum !== currentStep);
    });

    quizStepCounter.textContent = `Шаг ${currentStep} из ${TOTAL_STEPS}`;
    quizHint.textContent =
      currentStep === 4
        ? "Можно выбрать несколько вариантов"
        : "Выберите один вариант";
    quizPrevBtn.classList.toggle("hidden", currentStep === 1);
    quizNextBtn.textContent =
      currentStep === TOTAL_STEPS ? "Показать подборку" : "Далее";
    quizStepError.textContent = "";
    quizStepError.classList.add("hidden");

    setProgressWidth(currentStep);
    quizLotCounter.textContent = String(LOT_COUNTS[currentStep - 1]);
  }

  function isCurrentStepValid() {
    if (currentStep === 1) return Boolean(quizAnswers.rooms);
    if (currentStep === 2) return Boolean(quizAnswers.budget);
    if (currentStep === 3) return Boolean(quizAnswers.payment);
    if (currentStep === 4) return quizAnswers.priorities.length > 0;
    if (currentStep === 5) return Boolean(quizAnswers.timeline);
    return false;
  }

  function showQuizFinal() {
    quizStepsArea.classList.add("hidden");
    quizSuccessArea.classList.add("hidden");
    quizFinalArea.classList.remove("hidden");
    setProgressWidth(TOTAL_STEPS);
    quizLotCounter.textContent = String(LOT_COUNTS[TOTAL_STEPS]);
    quizFinalCount.textContent = String(LOT_COUNTS[TOTAL_STEPS]);
    quizPhoneInput.focus();
  }

  document.querySelectorAll("[data-quiz-field]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const field = btn.getAttribute("data-quiz-field");
      const value = btn.getAttribute("data-quiz-value");
      quizAnswers[field] = value;

      document
        .querySelectorAll(`[data-quiz-field="${field}"]`)
        .forEach((sibling) => {
          sibling.classList.remove("is-selected");
        });
      btn.classList.add("is-selected");
      quizStepError.classList.add("hidden");
    });
  });

  document.querySelectorAll("[data-quiz-multi]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = btn.getAttribute("data-quiz-value");
      const idx = quizAnswers.priorities.indexOf(value);
      if (idx >= 0) {
        quizAnswers.priorities.splice(idx, 1);
        btn.classList.remove("is-selected");
      } else {
        quizAnswers.priorities.push(value);
        btn.classList.add("is-selected");
      }
      quizStepError.classList.add("hidden");
    });
  });

  quizNextBtn.addEventListener("click", () => {
    if (!isCurrentStepValid()) {
      quizStepError.textContent =
        "Выберите хотя бы один вариант, чтобы продолжить.";
      quizStepError.classList.remove("hidden");
      return;
    }
    if (currentStep < TOTAL_STEPS) {
      currentStep += 1;
      renderQuizStep();
    } else {
      showQuizFinal();
    }
  });

  quizPrevBtn.addEventListener("click", () => {
    if (currentStep > 1) {
      currentStep -= 1;
      renderQuizStep();
    }
  });

  quizBackToStepsBtn.addEventListener("click", () => {
    quizFinalArea.classList.add("hidden");
    quizStepsArea.classList.remove("hidden");
    renderQuizStep();
  });

  quizRestartBtn.addEventListener("click", () => {
    currentStep = 1;
    quizAnswers.rooms = "";
    quizAnswers.budget = "";
    quizAnswers.payment = "";
    quizAnswers.priorities = [];
    quizAnswers.timeline = "";
    document.querySelectorAll(".quiz-option.is-selected").forEach((el) => {
      el.classList.remove("is-selected");
    });
    quizLeadForm.reset();
    quizSuccessArea.classList.add("hidden");
    quizFinalArea.classList.add("hidden");
    quizStepsArea.classList.remove("hidden");
    renderQuizStep();
  });

  document.querySelectorAll("[data-quiz-channel]").forEach((tab) => {
    tab.addEventListener("click", () => {
      selectedChannel = tab.getAttribute("data-quiz-channel") || "Telegram";
      document.querySelectorAll("[data-quiz-channel]").forEach((t) => {
        t.classList.remove("is-active");
      });
      tab.classList.add("is-active");
    });
  });

  quizPhoneInput.addEventListener("input", () => {
    quizPhoneInput.value = formatPhone(quizPhoneInput.value);
  });

  quizLeadForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    ["quizPhoneError", "quizConsentError"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = "";
        el.classList.add("hidden");
      }
    });
    quizFormAlert.textContent = "";
    quizFormAlert.classList.add("hidden");

    const phone = quizPhoneInput.value.trim();
    const consent = quizConsentInput.checked;

    let hasError = false;
    if (phone.replace(/\D/g, "").length < 10) {
      showError("quizPhoneError", "Введите корректный номер телефона.");
      hasError = true;
    }
    if (!consent) {
      showError("quizConsentError", "Необходимо согласие на обработку данных.");
      hasError = true;
    }
    if (hasError) return;

    quizSubmitBtn.disabled = true;
    const prevLabel = quizSubmitBtn.textContent;
    quizSubmitBtn.textContent = "Отправка...";

    try {
      const { ok, result } = await postLead({
        source: "quiz_complete",
        phone,
        consent,
        channel: selectedChannel,
        quizAnswers,
        website: document.getElementById("quizWebsite").value,
      });

      if (!ok) {
        if (result && result.errors) {
          if (result.errors.phone)
            showError("quizPhoneError", result.errors.phone);
          if (result.errors.consent)
            showError("quizConsentError", result.errors.consent);
        }
        quizFormAlert.textContent =
          (result && result.message) || "Ошибка отправки квиза.";
        quizFormAlert.classList.remove("hidden");
        return;
      }

      quizFinalArea.classList.add("hidden");
      quizSuccessArea.classList.remove("hidden");
    } catch (_) {
      quizFormAlert.textContent =
        "Нет соединения с сервером. Проверьте интернет и попробуйте снова.";
      quizFormAlert.classList.remove("hidden");
    } finally {
      quizSubmitBtn.disabled = false;
      quizSubmitBtn.textContent = prevLabel;
    }
  });

  /* ======================== СЕКЦИЯ 4: ФИЛЬТР ПЛАНИРОВОК ======================== */
  const filterTabs = document.querySelectorAll("[data-layout-filter]");
  const layoutCards = document.querySelectorAll("[data-layout-card]");

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const filter = tab.getAttribute("data-layout-filter");
      filterTabs.forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");

      layoutCards.forEach((card) => {
        const type = card.getAttribute("data-layout-card");
        const visible = filter === "all" || type === filter;
        card.classList.toggle("hidden", !visible);
      });
    });
  });

  /* ======================== СЕКЦИЯ 5: ЛОКАЦИЯ И КАРТА ======================== */
  const locationItems = document.querySelectorAll("[data-location-id]");
  const mapPins = document.querySelectorAll("[data-map-pin]");
  const locationFilters = document.querySelectorAll("[data-location-filter]");
  const mapDetailTitle = document.getElementById("mapDetailTitle");
  const mapDetailTime = document.getElementById("mapDetailTime");
  const mapDetailDesc = document.getElementById("mapDetailDesc");

  function selectLocation(locId) {
    const activeItem = document.querySelector(`[data-location-id="${locId}"]`);
    if (!activeItem) return;

    locationItems.forEach((item) => {
      item.classList.toggle(
        "is-active",
        item.getAttribute("data-location-id") === locId,
      );
    });
    mapPins.forEach((pin) => {
      pin.classList.toggle(
        "is-active",
        pin.getAttribute("data-map-pin") === locId,
      );
    });

    if (mapDetailTitle)
      mapDetailTitle.textContent =
        activeItem.getAttribute("data-location-title") || "";
    if (mapDetailTime)
      mapDetailTime.textContent =
        activeItem.getAttribute("data-location-time") || "";
    if (mapDetailDesc)
      mapDetailDesc.textContent =
        activeItem.getAttribute("data-location-desc") || "";
  }

  locationItems.forEach((item) => {
    item.addEventListener("click", () => {
      selectLocation(item.getAttribute("data-location-id"));
    });
  });

  mapPins.forEach((pin) => {
    const activate = () => selectLocation(pin.getAttribute("data-map-pin"));
    pin.addEventListener("click", activate);
    pin.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });
  });

  locationFilters.forEach((tab) => {
    tab.addEventListener("click", () => {
      const mode = tab.getAttribute("data-location-filter");
      locationFilters.forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");

      let firstVisibleId = null;
      locationItems.forEach((item) => {
        const itemMode = item.getAttribute("data-location-mode");
        const visible = mode === "all" || itemMode === mode;
        item.classList.toggle("hidden", !visible);
        if (visible && !firstVisibleId) {
          firstVisibleId = item.getAttribute("data-location-id");
        }
      });

      if (firstVisibleId) {
        selectLocation(firstVisibleId);
      }
    });
  });

  /* ======================== СЕКЦИЯ 6: ИПОТЕЧНЫЙ КАЛЬКУЛЯТОР ======================== */
  const calcProgramTabs = document.querySelectorAll("[data-calc-program]");
  const calcPriceInput = document.getElementById("calcPrice");
  const calcDownInput = document.getElementById("calcDown");
  const calcTermInput = document.getElementById("calcTerm");
  const calcPriceVal = document.getElementById("calcPriceVal");
  const calcDownVal = document.getElementById("calcDownVal");
  const calcDownMinLabel = document.getElementById("calcDownMinLabel");
  const calcDownRub = document.getElementById("calcDownRub");
  const calcTermVal = document.getElementById("calcTermVal");
  const calcTermMinLabel = document.getElementById("calcTermMinLabel");
  const calcTermMaxLabel = document.getElementById("calcTermMaxLabel");
  const calcMonthlyOut = document.getElementById("calcMonthlyOut");
  const calcRateOut = document.getElementById("calcRateOut");
  const calcLoanOut = document.getElementById("calcLoanOut");
  const calcDownOut = document.getElementById("calcDownOut");
  const calcSubmitModalBtn = document.getElementById("calcSubmitModalBtn");

  const CALC_PROGRAMS = {
    family: {
      label: "Семейная ипотека 6%",
      rate: 6.0,
      minDown: 20.1,
      isInstallment: false,
    },
    installment: {
      label: "Рассрочка 0%",
      rate: 0.0,
      minDown: 30.0,
      isInstallment: true,
    },
    standard: {
      label: "Стандартная ипотека 18,5%",
      rate: 18.5,
      minDown: 20.1,
      isInstallment: false,
    },
  };

  let activeCalcProgram = "family";

  function formatMln(value) {
    return value.toFixed(1).replace(".", ",") + " млн ₽";
  }

  function formatRub(value) {
    return Math.round(value).toLocaleString("ru-RU") + " ₽/мес";
  }

  function formatYears(years) {
    const mod10 = years % 10;
    const mod100 = years % 100;
    if (mod10 === 1 && mod100 !== 11) return `${years} год`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14))
      return `${years} года`;
    return `${years} лет`;
  }

  function updateMortgageCalc() {
    if (!calcPriceInput || !calcDownInput || !calcTermInput) return;

    const cfg = CALC_PROGRAMS[activeCalcProgram] || CALC_PROGRAMS.family;
    const priceMln = Number(calcPriceInput.value);
    let downPct = Number(calcDownInput.value);
    if (downPct < cfg.minDown) {
      downPct = cfg.minDown;
      calcDownInput.value = String(downPct);
    }

    const priceRub = priceMln * 1000000;
    const downRub = priceRub * (downPct / 100);
    const loanRub = Math.max(priceRub - downRub, 0);

    let monthly = 0;
    let termText = "";

    if (cfg.isInstallment) {
      const months = Number(calcTermInput.value);
      monthly = months > 0 ? loanRub / months : 0;
      termText = `${months} мес.`;
    } else {
      const years = Number(calcTermInput.value);
      const months = years * 12;
      const monthlyRate = cfg.rate / 100 / 12;
      if (monthlyRate === 0) {
        monthly = loanRub / months;
      } else {
        const factor = Math.pow(1 + monthlyRate, months);
        monthly = (loanRub * monthlyRate * factor) / (factor - 1);
      }
      termText = formatYears(years);
    }

    calcPriceVal.textContent = formatMln(priceMln);
    calcDownVal.textContent = `${downPct.toFixed(1).replace(".0", "").replace(".", ",")}%`;
    calcDownRub.textContent = formatMln(downRub / 1000000);
    calcTermVal.textContent = termText;

    calcMonthlyOut.textContent = formatRub(monthly);
    calcRateOut.textContent = `${cfg.rate.toFixed(1).replace(".", ",")}%`;
    calcLoanOut.textContent = formatMln(loanRub / 1000000);
    calcDownOut.textContent = formatMln(downRub / 1000000);

    if (calcSubmitModalBtn) {
      calcSubmitModalBtn.setAttribute(
        "data-layout-label",
        `${cfg.label} · Квартира ${formatMln(priceMln)} · Взнос ${calcDownVal.textContent} · ${termText} (~${formatRub(monthly)})`,
      );
    }
  }

  calcProgramTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const key = tab.getAttribute("data-calc-program");
      if (!key || !(key in CALC_PROGRAMS)) return;
      activeCalcProgram = key;
      const cfg = CALC_PROGRAMS[key];

      calcProgramTabs.forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");

      calcDownInput.min = String(cfg.minDown);
      if (calcDownMinLabel) {
        calcDownMinLabel.textContent = `${cfg.minDown.toFixed(1).replace(".0", "").replace(".", ",")}%`;
      }

      if (cfg.isInstallment) {
        calcTermInput.min = "6";
        calcTermInput.max = "24";
        calcTermInput.step = "6";
        calcTermInput.value = "24";
        if (calcTermMinLabel) calcTermMinLabel.textContent = "6 мес.";
        if (calcTermMaxLabel) calcTermMaxLabel.textContent = "24 мес.";
      } else {
        calcTermInput.min = "5";
        calcTermInput.max = "30";
        calcTermInput.step = "1";
        calcTermInput.value = "20";
        if (calcTermMinLabel) calcTermMinLabel.textContent = "5 лет";
        if (calcTermMaxLabel) calcTermMaxLabel.textContent = "30 лет";
      }

      updateMortgageCalc();
    });
  });

  [calcPriceInput, calcDownInput, calcTermInput].forEach((input) => {
    if (input) input.addEventListener("input", updateMortgageCalc);
  });

  updateMortgageCalc();

  /* ======================== СЕКЦИЯ 7: СЛАЙДЕР ХОДА СТРОИТЕЛЬСТВА ======================== */
  const CONSTRUCTION_SLIDES = [
    {
      badge: "Ноябрь 2026 · Фотоотчёт площадки",
      title: "Остекление Корпуса 1 и монтаж фасадов",
      desc: "Установлено 85% двухкамерных стеклопакетов в первом корпусе, начата черновая разводка отопления и вентиляции.",
    },
    {
      badge: "Октябрь 2026 · Фотоотчёт площадки",
      title: "Клинкерные фасады Корпуса 2 и кровля",
      desc: "Завершено устройство кровли первого корпуса, во втором корпусе ведётся утепление и облицовка клинкерным кирпичом.",
    },
    {
      badge: "Сентябрь 2026 · Фотоотчёт площадки",
      title: "Монолит подземного паркинга и стилобат",
      desc: "Полностью завершена гидроизоляция подземного паркинга, начата подготовка основания под приватный двор-парк.",
    },
  ];

  let constructionSlideIdx = 0;
  const constructionDateBadge = document.getElementById(
    "constructionDateBadge",
  );
  const constructionCounter = document.getElementById("constructionCounter");
  const constructionSlideTitle = document.getElementById(
    "constructionSlideTitle",
  );
  const constructionSlideDesc = document.getElementById(
    "constructionSlideDesc",
  );
  const constructionTabs = document.querySelectorAll("[data-construction-tab]");
  const constructionSvgs = document.querySelectorAll(
    "[data-construction-slide]",
  );
  const constructionPrevBtn = document.getElementById("constructionPrevBtn");
  const constructionNextBtn = document.getElementById("constructionNextBtn");

  function renderConstructionSlide(index) {
    const total = CONSTRUCTION_SLIDES.length;
    constructionSlideIdx = ((index % total) + total) % total;
    const item = CONSTRUCTION_SLIDES[constructionSlideIdx];

    if (constructionDateBadge) constructionDateBadge.textContent = item.badge;
    if (constructionCounter)
      constructionCounter.textContent = `${constructionSlideIdx + 1} / ${total}`;
    if (constructionSlideTitle) constructionSlideTitle.textContent = item.title;
    if (constructionSlideDesc) constructionSlideDesc.textContent = item.desc;

    constructionSvgs.forEach((svg) => {
      const idx = Number(svg.getAttribute("data-construction-slide"));
      svg.classList.toggle("hidden", idx !== constructionSlideIdx);
    });

    constructionTabs.forEach((tab) => {
      const idx = Number(tab.getAttribute("data-construction-tab"));
      tab.classList.toggle("is-active", idx === constructionSlideIdx);
    });
  }

  constructionTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      renderConstructionSlide(
        Number(tab.getAttribute("data-construction-tab")),
      );
    });
  });

  if (constructionPrevBtn) {
    constructionPrevBtn.addEventListener("click", () =>
      renderConstructionSlide(constructionSlideIdx - 1),
    );
  }
  if (constructionNextBtn) {
    constructionNextBtn.addEventListener("click", () =>
      renderConstructionSlide(constructionSlideIdx + 1),
    );
  }

  /* ======================== СЕКЦИЯ 8: ФИНАЛЬНАЯ ФОРМА ЗАПИСИ НА ВИЗИТ ======================== */
  const visitForm = document.getElementById("visitForm");
  const visitFormContainer = document.getElementById("visitFormContainer");
  const visitSuccessContainer = document.getElementById(
    "visitSuccessContainer",
  );
  const visitNameInput = document.getElementById("visitName");
  const visitPhoneInput = document.getElementById("visitPhone");
  const visitConsentInput = document.getElementById("visitConsent");
  const visitSubmitBtn = document.getElementById("visitSubmitBtn");
  const visitFormAlert = document.getElementById("visitFormAlert");
  const visitResetBtn = document.getElementById("visitResetBtn");
  const visitFormatTabs = document.querySelectorAll("[data-visit-format]");

  let selectedVisitFormat = "В офисе продаж";

  visitFormatTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      selectedVisitFormat =
        tab.getAttribute("data-visit-format") || "В офисе продаж";
      visitFormatTabs.forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
    });
  });

  if (visitPhoneInput) {
    visitPhoneInput.addEventListener("input", () => {
      visitPhoneInput.value = formatPhone(visitPhoneInput.value);
    });
  }

  if (visitResetBtn) {
    visitResetBtn.addEventListener("click", () => {
      if (visitForm) visitForm.reset();
      if (visitSuccessContainer) visitSuccessContainer.classList.add("hidden");
      if (visitFormContainer) visitFormContainer.classList.remove("hidden");
    });
  }

  if (visitForm) {
    visitForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      ["visitNameError", "visitPhoneError", "visitConsentError"].forEach(
        (id) => {
          const el = document.getElementById(id);
          if (el) {
            el.textContent = "";
            el.classList.add("hidden");
          }
        },
      );
      visitFormAlert.textContent = "";
      visitFormAlert.classList.add("hidden");

      const payload = {
        name: visitNameInput.value.trim(),
        phone: visitPhoneInput.value.trim(),
        source: "visit_booking",
        comment: `Формат встречи: ${selectedVisitFormat}`,
        consent: visitConsentInput.checked,
        website: document.getElementById("visitWebsite").value,
      };

      let hasError = false;
      if (payload.name.length < 2) {
        showError("visitNameError", "Введите ваше имя (минимум 2 символа).");
        hasError = true;
      }
      if (payload.phone.replace(/\D/g, "").length < 10) {
        showError("visitPhoneError", "Введите корректный номер телефона.");
        hasError = true;
      }
      if (!payload.consent) {
        showError(
          "visitConsentError",
          "Необходимо согласие на обработку данных.",
        );
        hasError = true;
      }
      if (hasError) return;

      visitSubmitBtn.disabled = true;
      const prevLabel = visitSubmitBtn.textContent;
      visitSubmitBtn.textContent = "Отправка...";

      try {
        const { ok, result } = await postLead(payload);
        if (!ok) {
          if (result && result.errors) {
            if (result.errors.name)
              showError("visitNameError", result.errors.name);
            if (result.errors.phone)
              showError("visitPhoneError", result.errors.phone);
            if (result.errors.consent)
              showError("visitConsentError", result.errors.consent);
          }
          visitFormAlert.textContent =
            (result && result.message) || "Ошибка отправки формы.";
          visitFormAlert.classList.remove("hidden");
          return;
        }

        visitForm.reset();
        visitFormContainer.classList.add("hidden");
        visitSuccessContainer.classList.remove("hidden");
      } catch (_) {
        visitFormAlert.textContent =
          "Нет соединения с сервером. Проверьте интернет и попробуйте снова.";
        visitFormAlert.classList.remove("hidden");
      } finally {
        visitSubmitBtn.disabled = false;
        visitSubmitBtn.textContent = prevLabel;
      }
    });
  }

  renderConstructionSlide(0);


  /* ======================== ХЕДЕР ПОВЕРХ 100VH HERO ======================== */
  const siteHeader = document.getElementById("siteHeader");
  const heroSection = document.getElementById("heroSection");

  if (siteHeader && heroSection) {
    const syncHeaderTheme = () => {
      const threshold = Math.max(heroSection.offsetHeight - 90, 120);
      siteHeader.classList.toggle("is-scrolled", window.scrollY > threshold);
    };
    window.addEventListener("scroll", syncHeaderTheme, { passive: true });
    syncHeaderTheme();
  }

  renderQuizStep();
  refreshCsrfToken();
})();
