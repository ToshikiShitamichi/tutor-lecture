// 画面の準備ができたら、中の処理を動かす
$(function () {

  // ==============================
  // データの保存と読み込み
  // ==============================
  // データは、ブラウザの中の localStorage（ローカルストレージ）に保存する。
  // ページを閉じてもデータは残るが、ほかのパソコンやスマホとは共有されない。

  // 保存するときの名前（キー）
  const ITEMS_KEY = "bihin-kanri-items"; // 備品
  const LOANS_KEY = "bihin-kanri-loans"; // 貸し出しの記録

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

  // ==============================
  // 日付
  // ==============================

  // 「2026-12-03」を「2026/12/03」の形に変える
  function formatDate(date) {
    return date.replaceAll("-", "/");
  }

  // 今日の日付を、日本時間で「2026-12-03」の形にする
  // （"sv-SE" は、日付を「年-月-日」の形で表す地域の指定）
  function getToday() {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
  }

  // ==============================
  // 機能1：備品を登録する
  // ==============================

  // 貸し出しの「備品」の選択肢を、登録した備品で作り直す
  function renderItemOptions() {
    const items = loadList(ITEMS_KEY);
    const $select = $("#loan-item");
    const selectedId = $select.val(); // 作り直す前に選んでいた備品

    // 先頭に、まだ選んでいないときの表示を入れる
    const firstText = items.length === 0 ? "先に備品を登録してください" : "選んでください";
    $select.empty().append($("<option>").val("").text(firstText));

    // 登録した備品を、1つずつ選択肢に足す
    items.forEach(function (item) {
      $select.append($("<option>").val(item.id).text(item.name));
    });

    // 選んでいた備品があれば、選んだ状態に戻す
    if (selectedId) {
      $select.val(selectedId);
    }
  }

  // 「登録する」ボタンが押されたとき
  $("#item-form").on("submit", function (event) {
    event.preventDefault(); // ページが読み込み直されるのを止める
    clearMessage("#item-message");

    // 名前が空なら、ここで終わる（登録しない）
    const isOk = checkFields([
      { selector: "#item-name", message: "備品の名前を入力してください" }
    ]);
    if (!isOk) {
      return;
    }

    // 備品のデータを作って、一覧に足す
    const items = loadList(ITEMS_KEY);
    const item = {
      id: createId(items),
      name: getValue("#item-name")
    };
    items.push(item);

    // 保存できなかったら、メッセージを出して終わる
    if (!saveList(ITEMS_KEY, items)) {
      showMessage("#item-message", "error", "保存できませんでした。");
      return;
    }

    // 入力欄を空に戻し、貸し出しの選択肢にも反映する
    this.reset();
    renderItemOptions();
    showMessage("#item-message", "success", "「" + item.name + "」を登録しました。");
  });

  // ==============================
  // 機能2：貸し出しの名前、借りた日、返却予定日を記録する
  // 機能3：名前や日付が空のままでは貸し出しを記録できないようにする
  // ==============================

  // 「記録する」ボタンが押されたとき
  $("#loan-form").on("submit", function (event) {
    event.preventDefault();
    clearMessage("#loan-message");

    // 【機能3】空の欄が1つでもあれば、ここで終わる（記録しない）
    const isOk = checkFields([
      { selector: "#loan-item", message: "備品を選んでください" },
      { selector: "#borrower-name", message: "借りる人の名前を入力してください" },
      { selector: "#borrowed-date", message: "借りた日を入力してください" },
      { selector: "#due-date", message: "返却予定日を入力してください" }
    ]);
    if (!isOk) {
      return;
    }

    // 【機能2】貸し出しのデータを作って、記録に足す
    const loans = loadList(LOANS_KEY);
    const loan = {
      id: createId(loans),
      itemId: Number($("#loan-item").val()), // どの備品か（備品の id）
      borrowerName: getValue("#borrower-name"), // 借りる人の名前
      borrowedDate: getValue("#borrowed-date"), // 借りた日
      dueDate: getValue("#due-date") // 返却予定日
      // 返却日（returnedDate）は、返却を記録したときに足す
    };
    const itemName = $("#loan-item option:selected").text();
    loans.push(loan);

    // 保存できなかったら、メッセージを出して終わる
    if (!saveList(LOANS_KEY, loans)) {
      showMessage("#loan-message", "error", "保存できませんでした。");
      return;
    }

    // 入力欄を空に戻し、一覧にも反映して、記録した内容を表示する
    this.reset();
    renderLists();
    showMessage(
      "#loan-message",
      "success",
      "「" + itemName + "」の貸し出しを記録しました。" +
      "借りる人：" + loan.borrowerName +
      "、借りた日：" + formatDate(loan.borrowedDate) +
      "、返却予定日：" + formatDate(loan.dueDate)
    );
  });

  // ==============================
  // 機能4：今だれが何を持っているかを貸出一覧で表示する
  // 機能6：返却予定日を過ぎても返却が記録されていない備品を一覧で表示する
  // ==============================

  // 貸し出しの記録から、備品の名前を調べる
  function getItemName(loan) {
    const item = findById(loadList(ITEMS_KEY), loan.itemId);
    return item ? item.name : "（名前が分からない備品）";
  }

  // 表のマスを1つ作る。label は、スマホで左に出す見出し
  function createCell(label, text) {
    return $("<td>").attr("data-label", label).text(text);
  }

  // 一覧の1行（貸し出し1件分）を作る
  function createRow(loan) {
    const itemName = getItemName(loan);

    // 「返却」ボタン。どの貸し出しのボタンかが分かるように、id を持たせる
    const $button = $("<button>")
      .attr("type", "button")
      .attr("aria-label", itemName + "の返却を記録する") // 読み上げソフト用の説明
      .addClass("button button--sub return-button")
      .data("loan-id", loan.id)
      .text("返却");

    return $("<tr>").append(
      createCell("備品", itemName),
      createCell("借りている人", loan.borrowerName),
      createCell("借りた日", formatDate(loan.borrowedDate)),
      createCell("返却予定日", formatDate(loan.dueDate)),
      $("<td>").addClass("table__button-cell").append($button)
    );
  }

  // 1つの一覧を作り直す。selector は行を入れる場所、loans は表示する貸し出し
  function renderTable(selector, loans) {
    const $tbody = $(selector).empty();

    loans.forEach(function (loan) {
      $tbody.append(createRow(loan));
    });

    // 1件もないときは、表を隠して「ありません」の文を出す
    $tbody.closest("table").toggle(loans.length > 0);
    $(selector + "-empty").toggle(loans.length === 0);
  }

  // 2つの一覧を、今の記録で作り直す
  function renderLists() {
    // 【機能4】返却日がまだない貸し出し ＝ 今だれかが持っている備品
    const currentLoans = loadList(LOANS_KEY).filter(function (loan) {
      return !loan.returnedDate;
    });
    renderTable("#loan-list", currentLoans);

    // 【機能6】そのうち、返却予定日が今日より前のもの
    // （「年-月-日」の形なら、文字のまま比べても日付の前後が分かる。返却予定日の当日は含めない）
    const today = getToday();
    const overdueLoans = currentLoans.filter(function (loan) {
      return loan.dueDate < today;
    });
    renderTable("#overdue-list", overdueLoans);
  }

  // ==============================
  // 機能5：備品が返ってきたことを、返却日で記録する
  // ==============================

  const returnDialog = $("#return-dialog")[0]; // 返却を記録する小さな画面
  let returnLoanId = null;    // 今から返却を記録する貸し出しの id
  let $returnMessage = null;  // 結果のメッセージを出す場所（ボタンを押した一覧の中）

  // 一覧の「返却」ボタンが押されたとき
  // （ボタンはあとから作られるので、最初からある tbody で受け取る）
  $("#loan-list, #overdue-list").on("click", ".return-button", function () {
    const loan = findById(loadList(LOANS_KEY), $(this).data("loan-id"));

    // どの貸し出しの返却かを覚えておく
    returnLoanId = loan.id;
    $returnMessage = $(this).closest(".card").find(".message");

    // 前に開いたときの入力やメッセージを消す
    $("#return-form")[0].reset();
    clearFieldError("#returned-date");
    clearMessage("#return-message");
    clearMessage("#loan-list-section .message");
    clearMessage("#overdue-section .message");

    // 備品と借りている人を表示して、小さな画面を開く
    $("#return-target").text(getItemName(loan) + "（借りている人：" + loan.borrowerName + "）");
    returnDialog.showModal();
  });

  // 小さな画面の「やめる」ボタンが押されたとき
  $("#return-cancel").on("click", function () {
    returnDialog.close();
  });

  // 小さな画面の「記録する」ボタンが押されたとき
  $("#return-form").on("submit", function (event) {
    event.preventDefault();
    clearMessage("#return-message");

    // 返却日が空なら、ここで終わる（記録しない）
    const isOk = checkFields([
      { selector: "#returned-date", message: "返却日を入力してください" }
    ]);
    if (!isOk) {
      return;
    }

    // 貸し出しの記録に、返却日を足す（記録は消さずに残す）
    const loans = loadList(LOANS_KEY);
    const loan = findById(loans, returnLoanId);
    loan.returnedDate = getValue("#returned-date");

    // 保存できなかったら、メッセージを出して終わる
    if (!saveList(LOANS_KEY, loans)) {
      showMessage("#return-message", "error", "保存できませんでした。");
      return;
    }

    // 小さな画面を閉じ、一覧に反映して、記録した内容を表示する
    returnDialog.close();
    renderLists();
    showMessage(
      $returnMessage,
      "success",
      "「" + getItemName(loan) + "」の返却を記録しました。" +
      "返却日：" + formatDate(loan.returnedDate)
    );
  });

  // ==============================
  // そのほか
  // ==============================

  // 入力し直したら、その欄のエラーを消す
  $("input, select").on("input change", function () {
    clearFieldError("#" + this.id);
  });

  // ほかのタブなどから戻ってきたら、一覧を作り直す
  // （開いたまま日付が変わっても、返却予定日を過ぎた備品が分かるようにするため）
  $(document).on("visibilitychange", function () {
    if (!document.hidden) {
      renderItemOptions();
      renderLists();
    }
  });

  // ==============================
  // ページを開いたときに行うこと
  // ==============================
  renderItemOptions();
  renderLists();
});
