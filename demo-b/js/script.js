// 画面の準備ができたら、中の処理を動かす
$(function () {

  // ==============================
  // データの保存と読み込み
  // ==============================
  // データは、ブラウザの中の localStorage（ローカルストレージ）に保存する。
  // ページを閉じてもデータは残るが、ほかのパソコンやスマホとは共有されない。

  // 保存するときの名前（キー）
  const REPORTS_KEY = "nippo-kanri-reports";       // 日報
  const LAST_STAFF_KEY = "nippo-kanri-last-staff"; // 最後に登録した担当者の名前

  // 保存したデータを、配列で読み込む
  function loadList(key) {
    const text = localStorage.getItem(key);

    // まだ何も保存していないときは、空の配列にする
    if (text === null) {
      return [];
    }

    // 文字で保存されているので、配列に戻す
    return JSON.parse(text);
  }

  // 配列を保存する。保存できたら true、できなかったら false を返す
  function saveList(key, list) {
    try {
      // localStorage には文字しか保存できないので、配列を文字に変える
      localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch (error) {
      // 保存できる量を超えたときなどは、ここに来る
      console.error(error);
      return false;
    }
  }

  // 新しいデータに付ける番号（id）を決める。今ある一番大きい番号に1を足す
  function createId(list) {
    let maxId = 0;
    list.forEach(function (data) {
      maxId = Math.max(maxId, data.id);
    });
    return maxId + 1;
  }

  // 番号（id）が同じデータを、配列から1つ探す。なければ undefined になる
  function findById(list, id) {
    return list.find(function (data) {
      return data.id === id;
    });
  }

  // 削除していない日報だけを読み込む
  // （削除した日報は、データから消さずに「削除した日（deletedAt）」を付けて残している）
  function loadActiveReports() {
    return loadList(REPORTS_KEY).filter(function (report) {
      return !report.deletedAt;
    });
  }

  // ==============================
  // 入力のチェックとメッセージ
  // ==============================

  // 入力欄の値を取り出す。trim() で前後の空白を消すので、空白だけの入力は「空」になる
  function getValue(selector) {
    return $(selector).val().trim();
  }

  // 入力欄の下に、エラーのメッセージを出す
  function showFieldError(selector, message) {
    $(selector).attr("aria-invalid", "true"); // 枠を赤くする目印（style.css で使う）
    $(selector + "-error").text(message);
  }

  // 入力欄のエラーを消す
  function clearFieldError(selector) {
    $(selector).removeAttr("aria-invalid");
    $(selector + "-error").text("");
  }

  // 日報の4つの欄と、空のときのメッセージ
  const REPORT_FIELDS = [
    { selector: "#staff", message: "担当者を入力してください" },
    { selector: "#customer", message: "顧客を入力してください" },
    { selector: "#next-date", message: "いつやるかを入力してください" },
    { selector: "#next-action", message: "次に何をすべきかを入力してください" }
  ];

  // 空の欄がないかを確かめる。全部入っていたら true、空の欄があれば false を返す
  // fields は { selector: 入力欄, message: 空のときのメッセージ } の配列
  function checkFields(fields) {
    let firstEmpty = null; // 最初に見つかった空の欄

    fields.forEach(function (field) {
      clearFieldError(field.selector);

      if (getValue(field.selector) === "") {
        showFieldError(field.selector, field.message);
        if (firstEmpty === null) {
          firstEmpty = field.selector;
        }
      }
    });

    // 空の欄があれば、最初の空の欄に入力位置を移す
    if (firstEmpty !== null) {
      $(firstEmpty).trigger("focus");
      return false;
    }
    return true;
  }

  // 結果のメッセージを出す。type は "success"（成功）か "error"（失敗）
  function showMessage(target, type, message) {
    $(target)
      .removeClass("message--success message--error")
      .addClass("message--" + type)
      // 入力された文字は .html() ではなく .text() で表示する
      // （HTMLとして動いてしまうのを防ぐため）
      .text(message);
  }

  // 結果のメッセージを消す
  function clearMessage(target) {
    $(target).text("");
  }

  // 画面の中のメッセージを、すべて消す
  function clearAllMessages() {
    clearMessage(".card .message");
  }

  // ==============================
  // 日付
  // ==============================
  // 日付は「2026-12-25」の形の文字で扱う。

  // 「2026-12-25」を「2026/12/25」の形に変える
  function formatDate(date) {
    return date.replaceAll("-", "/");
  }

  // 今日の日付を、日本時間で「2026-12-25」の形にする
  // （"sv-SE" は、日付を「年-月-日」の形で表す地域の指定）
  function getToday() {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
  }

  // 年・月・日の数から、「2026-12-25」の形の文字を作る
  // （Date.UTC を使うと、パソコンの時間の設定に左右されずに計算できる。
  //   日が月末をこえたときは、次の月に繰り上がる）
  function toDateText(year, month, day) {
    return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
  }

  // 日付に、日数を足す（例：「2026-12-25」に7日を足すと「2027-01-01」）
  function addDays(dateText, days) {
    const parts = dateText.split("-").map(Number); // [年, 月, 日] の数にする
    return toDateText(parts[0], parts[1], parts[2] + days);
  }

  // 日付に、月数を足す（例：「2026-12-25」に1か月を足すと「2027-01-25」）
  // 足した月にその日がないときは、その月の最後の日にする（例：1月31日の1か月後は2月28日）
  function addMonths(dateText, months) {
    const parts = dateText.split("-").map(Number);
    const month = parts[1] + months;
    // 「次の月の0日」は「その月の最後の日」になる
    const lastDay = new Date(Date.UTC(parts[0], month, 0)).getUTCDate();
    return toDateText(parts[0], month, Math.min(parts[2], lastDay));
  }

  // ==============================
  // 【入力を楽に】担当者の名前を覚えておく
  // ==============================

  // 最後に登録した担当者の名前を読み込む（まだなければ空にする）
  function loadLastStaff() {
    return localStorage.getItem(LAST_STAFF_KEY) || "";
  }

  // 担当者の名前を覚えておく（保存できなくても、日報の登録には関係ないので何もしない）
  function saveLastStaff(name) {
    try {
      localStorage.setItem(LAST_STAFF_KEY, name);
    } catch (error) {
      console.error(error);
    }
  }

  // 入力欄を空に戻す。担当者だけは、覚えておいた名前を入れる
  function resetForm() {
    $("#report-form")[0].reset();
    $("#staff").val(loadLastStaff());
    REPORT_FIELDS.forEach(function (field) {
      clearFieldError(field.selector);
    });
  }

  // ==============================
  // 【入力を楽に】「明日」「1週間後」「1か月後」のボタン
  // ==============================

  $(".chip").on("click", function () {
    const today = getToday();
    const days = $(this).data("days");     // 足す日数（data-days）
    const months = $(this).data("months"); // 足す月数（data-months）

    const date = days ? addDays(today, days) : addMonths(today, months);

    // 「いつ」に入れる（change を起こして、エラーの表示も消す）
    $("#next-date").val(date).trigger("change");
  });

  // ==============================
  // 機能1：日報を「どの顧客に、いつ、次に何をすべきか」の欄で登録する
  // 機能6：日報を修正する
  // ==============================

  let editingId = null; // 修正している日報の id（登録しているときは null）

  // 修正を始める。日報の内容を入力欄に入れて、登録の欄を「修正」の欄に変える
  function startEdit(report) {
    editingId = report.id;

    resetForm();
    $("#staff").val(report.staff || "");
    $("#customer").val(report.customer);
    $("#next-date").val(report.nextDate);
    $("#next-action").val(report.nextAction);

    $("#form-title").text("日報を修正する");
    $("#submit-icon").text("save");
    $("#submit-text").text("修正する");
    $("#edit-cancel").prop("hidden", false);

    // 修正の欄まで画面を動かし、最初の欄に入力位置を移す
    // （preventScroll：入力位置を移すときに、画面がもう一度動かないようにする指定）
    $("#form-section")[0].scrollIntoView({ behavior: "smooth" });
    $("#staff")[0].focus({ preventScroll: true });
  }

  // 修正をやめて、登録の欄に戻す
  function endEdit() {
    editingId = null;

    resetForm();
    $("#form-title").text("日報を登録する");
    $("#submit-icon").text("edit_note");
    $("#submit-text").text("登録する");
    $("#edit-cancel").prop("hidden", true);
  }

  // 入力欄の内容を、日報の形にまとめる
  function getFormValues() {
    return {
      staff: getValue("#staff"),           // 担当者
      customer: getValue("#customer"),     // どの顧客に
      nextDate: getValue("#next-date"),    // いつ（「2026-12-25」の形）
      nextAction: getValue("#next-action") // 次に何をすべきか
    };
  }

  // 【機能1】新しい日報を登録する
  function addReport() {
    const reports = loadList(REPORTS_KEY);
    const report = getFormValues();
    report.id = createId(reports);
    // 「対応した」（done）と「削除した日」（deletedAt）は、あとで記録したときに足す
    reports.push(report);

    // 保存できなかったら、メッセージを出して終わる
    if (!saveList(REPORTS_KEY, reports)) {
      showMessage("#report-message", "error", "保存できませんでした。");
      return;
    }

    // 【入力を楽に】担当者の名前を覚えておく
    saveLastStaff(report.staff);

    // 入力欄を空に戻し、一覧にも反映して、登録した内容を表示する
    resetForm();
    renderLists();
    showMessage(
      "#report-message",
      "success",
      "日報を登録しました。" +
      "担当者：" + report.staff +
      "、顧客：" + report.customer +
      "、いつ：" + formatDate(report.nextDate)
    );

    // 【入力を楽に】続けて次の顧客を書けるように、「どの顧客に」に入力位置を移す
    $("#customer").trigger("focus");
  }

  // 【機能6】修正している日報を、入力欄の内容で上書きする
  function updateReport() {
    const reports = loadList(REPORTS_KEY);
    const report = findById(reports, editingId);

    // ほかのタブなどで削除されていたら、修正できない
    if (!report || report.deletedAt) {
      endEdit();
      renderLists();
      showMessage("#report-message", "error", "この日報は削除されているため、修正できませんでした。");
      return;
    }

    // 4つの欄を上書きする（「対応した」かどうかは変えない）
    Object.assign(report, getFormValues());

    if (!saveList(REPORTS_KEY, reports)) {
      showMessage("#report-message", "error", "保存できませんでした。");
      return;
    }

    endEdit();
    renderLists();
    showMessage("#report-message", "success", "「" + report.customer + "」の日報を修正しました。");
  }

  // 「登録する」「修正する」ボタンが押されたとき
  $("#report-form").on("submit", function (event) {
    event.preventDefault(); // ページが読み込み直されるのを止める
    clearAllMessages();     // 前に出したメッセージを、すべて消す

    // 空の欄が1つでもあれば、ここで終わる（登録・修正しない）
    if (!checkFields(REPORT_FIELDS)) {
      return;
    }

    // 修正している日報がなければ登録、あれば修正する
    if (editingId === null) {
      addReport();
    } else {
      updateReport();
    }
  });

  // 修正の「やめる」ボタンが押されたとき
  $("#edit-cancel").on("click", function () {
    clearAllMessages();
    endEdit();
  });

  // ==============================
  // 一覧を作る
  // 機能2：全員分の「次にやること」を、日付の近い順に一覧で表示する
  // 機能4：次にやる日を過ぎてもまだ対応していない顧客を、一覧で表示する
  // 機能5：日報を一覧で表示する
  // ==============================

  // 担当者の名前を返す
  // （担当者の欄を足す前に登録した日報には名前がないので、「未入力」と出す）
  function getStaffName(report) {
    return report.staff || "（未入力）";
  }

  // 表のマスを1つ作る。label は、スマホで左に出す見出し
  function createCell(label, text) {
    return $("<td>").attr("data-label", label).text(text);
  }

  // 一覧のボタンを1つ作る。どの日報のボタンかが分かるように、日報の id を持たせる
  function createButton(text, className, report, ariaLabel) {
    return $("<button>")
      .attr("type", "button")
      .attr("aria-label", ariaLabel) // 読み上げソフト用の説明
      .addClass("button " + className)
      .data("report-id", report.id)
      .text(text);
  }

  // 「次にやること」と「過ぎた顧客」の1行を作る
  function createTodoRow(report) {
    const $doneButton = createButton(
      "対応した", "button--sub done-button", report,
      report.customer + "の次にやることを、対応したと記録する"
    );

    return $("<tr>").append(
      createCell("いつ", formatDate(report.nextDate)).addClass("table__nowrap"),
      createCell("担当者", getStaffName(report)),
      createCell("どの顧客に", report.customer),
      createCell("次に何をすべきか", report.nextAction),
      $("<td>").addClass("table__button-cell").append($doneButton)
    );
  }

  // 「日報一覧」の1行を作る
  function createReportRow(report) {
    const $editButton = createButton("修正", "button--sub edit-button", report, report.customer + "の日報を修正する");
    const $deleteButton = createButton("削除", "button--delete delete-button", report, report.customer + "の日報を削除する");

    // 状態：「対応した」と記録していれば「対応した」、まだなら「まだ」
    const $statusCell = createCell("状態", report.done ? "対応した" : "まだ")
      .addClass("table__nowrap")
      .toggleClass("status--done", Boolean(report.done));

    return $("<tr>").append(
      createCell("担当者", getStaffName(report)),
      createCell("どの顧客に", report.customer),
      createCell("いつ", formatDate(report.nextDate)).addClass("table__nowrap"),
      createCell("次に何をすべきか", report.nextAction),
      $statusCell,
      $("<td>").addClass("table__button-cell table__button-cell--two").append(
        $("<div>").addClass("table__buttons").append($editButton, $deleteButton)
      )
    );
  }

  // 1つの一覧を作り直す
  // selector は行を入れる場所、reports は表示する日報、createRow は1行を作る関数
  function renderTable(selector, reports, createRow) {
    const $tbody = $(selector).empty();

    reports.forEach(function (report) {
      $tbody.append(createRow(report));
    });

    // 1件もないときは、表を隠して「ありません」の文を出す
    $tbody.closest("table").toggle(reports.length > 0);
    $(selector + "-empty").toggle(reports.length === 0);
  }

  // 3つの一覧を、今の日報で作り直す
  function renderLists() {
    const reports = loadActiveReports();

    // 【機能5】日報一覧：新しく登録したもの（id が大きいもの）が上
    const allReports = reports.slice().sort(function (a, b) {
      return b.id - a.id;
    });
    renderTable("#report-list", allReports, createReportRow);

    // 【機能2】まだ「対応した」と記録していない日報を、「いつ」が早い順に並べる
    // （「年-月-日」の形なら、文字のまま比べても日付の前後が分かる。
    //   同じ日付のときは、先に登録したものが上になる）
    const todoReports = reports.filter(function (report) {
      return !report.done;
    });
    todoReports.sort(function (a, b) {
      return a.nextDate.localeCompare(b.nextDate);
    });
    renderTable("#todo-list", todoReports, createTodoRow);

    // 【機能4】そのうち、「いつ」が今日より前のもの（今日の分は含めない）
    const today = getToday();
    const overdueReports = todoReports.filter(function (report) {
      return report.nextDate < today;
    });
    renderTable("#overdue-list", overdueReports, createTodoRow);
  }

  // ==============================
  // 確認の小さな画面（「対応した」の記録と、削除で使う）
  // ==============================

  const confirmDialog = $("#confirm-dialog")[0];
  let confirmAction = null;  // 「記録する」「削除する」が押されたときに行う処理
  let $resultMessage = null; // 結果のメッセージを出す場所（ボタンを押した一覧の中）

  // 確認の小さな画面を開く
  // options は { title: 見出し, okText: ボタンの文字, okIcon: ボタンのアイコン, isDanger: 赤いボタンにするか, action: 行う処理 }
  function openConfirm(button, report, options) {
    confirmAction = options.action;
    $resultMessage = $(button).closest(".card").find(".message");

    // 前に出したメッセージを消す
    clearAllMessages();
    clearMessage("#confirm-message");

    // 見出し、ボタン、どの日報かを表示する
    $("#confirm-title").text(options.title);
    $("#confirm-ok-text").text(options.okText);
    $("#confirm-ok-icon").text(options.okIcon);
    $("#confirm-ok").toggleClass("button--danger", options.isDanger);
    $("#confirm-staff").text(getStaffName(report));
    $("#confirm-customer").text(report.customer);
    $("#confirm-action").text(report.nextAction);

    confirmDialog.showModal();
  }

  // 「やめる」ボタンが押されたとき
  $("#confirm-cancel").on("click", function () {
    confirmDialog.close();
  });

  // 「記録する」「削除する」ボタンが押されたとき
  $("#confirm-ok").on("click", function () {
    // 処理を行う。うまくいったら結果のメッセージ、いかなかったら null が返ってくる
    const message = confirmAction();

    if (message === null) {
      showMessage("#confirm-message", "error", "保存できませんでした。");
      return;
    }

    // 小さな画面を閉じ、一覧に反映して、結果を表示する
    confirmDialog.close();
    renderLists();
    showMessage($resultMessage, "success", message);
  });

  // 日報に変更を加えて保存する。change は、日報を受け取って中身を変える関数
  // うまくいったら変えた日報、いかなかったら null を返す
  function changeReport(reportId, change) {
    const reports = loadList(REPORTS_KEY);
    const report = findById(reports, reportId);

    // ほかのタブなどで削除されていたら、何もしない
    if (!report || report.deletedAt) {
      return null;
    }

    change(report);
    return saveList(REPORTS_KEY, reports) ? report : null;
  }

  // ==============================
  // 機能3：次にやることを済ませたら、「対応した」と記録する
  // ==============================

  // 「対応した」ボタンが押されたとき
  // （ボタンはあとから作られるので、最初からある tbody で受け取る）
  $("#todo-list, #overdue-list").on("click", ".done-button", function () {
    const reportId = $(this).data("report-id");
    const report = findById(loadActiveReports(), reportId);

    openConfirm(this, report, {
      title: "「対応した」と記録しますか？",
      okText: "記録する",
      okIcon: "check",
      isDanger: false,
      action: function () {
        // 日報に「対応した」の印を付ける（日報は消さずに残す）
        const changed = changeReport(reportId, function (target) {
          target.done = true;
        });
        return changed ? "「" + changed.customer + "」の次にやることを、対応したと記録しました。" : null;
      }
    });
  });

  // ==============================
  // 機能6：日報を修正する（日報一覧の「修正」ボタン）
  // ==============================

  $("#report-list").on("click", ".edit-button", function () {
    const report = findById(loadActiveReports(), $(this).data("report-id"));
    clearAllMessages();
    startEdit(report);
  });

  // ==============================
  // 機能7：日報を削除する
  // ==============================

  $("#report-list").on("click", ".delete-button", function () {
    const reportId = $(this).data("report-id");
    const report = findById(loadActiveReports(), reportId);

    openConfirm(this, report, {
      title: "この日報を削除しますか？",
      okText: "削除する",
      okIcon: "delete",
      isDanger: true,
      action: function () {
        // データからは消さずに、削除した日（日本時間）を付ける。付いた日報は、どの一覧にも出ない
        const changed = changeReport(reportId, function (target) {
          target.deletedAt = getToday();
        });
        if (!changed) {
          return null;
        }

        // 修正している日報を削除したときは、修正をやめる
        if (editingId === reportId) {
          endEdit();
        }
        return "「" + changed.customer + "」の日報を削除しました。";
      }
    });
  });

  // ==============================
  // そのほか
  // ==============================

  // 入力し直したら、その欄のエラーを消す
  $("input, textarea").on("input change", function () {
    clearFieldError("#" + this.id);
  });

  // ほかのタブなどから戻ってきたら、一覧を作り直す
  // （ほかのタブで登録した日報を出すため。開いたまま日付が変わっても、過ぎた顧客が分かるようにするため）
  $(document).on("visibilitychange", function () {
    if (!document.hidden) {
      renderLists();
    }
  });

  // ==============================
  // ページを開いたときに行うこと
  // ==============================
  resetForm();   // 担当者に、覚えておいた名前を入れる
  renderLists();
});
