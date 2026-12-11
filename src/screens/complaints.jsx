import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import AdminLayout from "../components/AdminLayout";

const COMPLAINTS_URL = "https://6b09a6496a4ecd58b007c788.mockapi.io/complaints";
const USERS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/users";
const PRODUCTS_URL = "https://6af02a41b9925b27ce173abb.mockapi.io/products";
const BUSINESS_URL = "https://6aedd445a677fe0fc14f8ae2.mockapi.io/buisness";

function Complaints() {
  const [complaints, setComplaints] = useState([]);
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [businesses, setBusinesses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [selectedUnblockBusiness, setSelectedUnblockBusiness] = useState(null);

  const [blocking, setBlocking] = useState(false);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("new");

  // ПОЛУЧЕНИЕ ДАННЫХ
  const getData = async () => {
    try {
      setLoading(true);

      const [complaintsRes, usersRes, productsRes, businessesRes] =
        await Promise.all([
          axios.get(COMPLAINTS_URL),
          axios.get(USERS_URL),
          axios.get(PRODUCTS_URL),
          axios.get(BUSINESS_URL),
        ]);

      setComplaints(
        Array.isArray(complaintsRes.data) ? complaintsRes.data : [],
      );

      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
      setProducts(Array.isArray(productsRes.data) ? productsRes.data : []);

      setBusinesses(
        Array.isArray(businessesRes.data) ? businessesRes.data : [],
      );
    } catch (error) {
      console.log("Ошибка загрузки жалоб:", error);
      alert("Не удалось загрузить жалобы");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getData();
  }, []);

  // ПОЛУЧЕНИЕ ДАННЫХ ЖАЛОБЫ
  const getComplaintDetails = (complaint) => {
    const buyer = users.find(
      (item) => String(item.id) === String(complaint.userId),
    );

    const product = products.find(
      (item) => String(item.id) === String(complaint.productId),
    );

    const business = businesses.find(
      (item) => String(item.id) === String(complaint.businessId),
    );

    const seller = users.find(
      (item) => String(item.id) === String(complaint.sellerId),
    );

    return { buyer, product, business, seller };
  };

  // ПРОВЕРКА БЛОКИРОВКИ
  const isComplaintBlocked = (complaint) => {
    const { product, business } = getComplaintDetails(complaint);

    return (
      product?.status === "Заблокирован" || business?.status === "Заблокирован"
    );
  };

  const newCount = complaints.filter(
    (item) => item.status !== "Рассмотрено",
  ).length;

  const blockedCount = complaints.filter((item) =>
    isComplaintBlocked(item),
  ).length;

  const unblockCount = businesses.filter(
    (item) => item.status === "Ожидание на снятие блока",
  ).length;

  // ФИЛЬТРАЦИЯ ЖАЛОБ
  const filteredComplaints = useMemo(() => {
    let result = complaints.filter((complaint) => {
      const { product, business } = getComplaintDetails(complaint);

      const blocked =
        product?.status === "Заблокирован" ||
        business?.status === "Заблокирован";

      return activeTab === "blocked"
        ? blocked
        : complaint.status !== "Рассмотрено";
    });

    const value = search.trim().toLowerCase();

    if (!value) return result;

    return result.filter((complaint) => {
      const { buyer, product, business, seller } =
        getComplaintDetails(complaint);

      return [
        complaint.reason,
        complaint.numberphone,
        complaint.userId,
        complaint.productId,
        complaint.businessId,
        complaint.sellerId,
        buyer?.firstname,
        buyer?.lastname,
        product?.name,
        business?.name,
        seller?.firstname,
        seller?.lastname,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(value);
    });
  }, [complaints, users, products, businesses, search, activeTab]);

  // ФОРМАТ ДАТЫ
  const formatDate = (date) => {
    if (!date) return "Не указана";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return date;

    return parsed.toLocaleString("ru-RU");
  };

  // БЛОКИРОВКА ИЛИ СНЯТИЕ БЛОКИРОВКИ ТОВАРА / МАГАЗИНА ИЗ ЖАЛОБЫ
  const blockTarget = async (type) => {
    if (!selectedComplaint || blocking) return;

    const { product, business } = getComplaintDetails(selectedComplaint);

    const target = type === "product" ? product : business;
    const targetName = type === "product" ? "товар" : "магазин";
    const url = type === "product" ? PRODUCTS_URL : BUSINESS_URL;

    if (!target) {
      alert(`${type === "product" ? "Товар" : "Магазин"} не найден в базе`);
      return;
    }

    const isBlocked = target.status === "Заблокирован";
    const newStatus = isBlocked ? "Активен" : "Заблокирован";

    const actionText = isBlocked
      ? `снять блокировку с ${targetName}`
      : `заблокировать ${targetName}`;

    const confirmed = window.confirm(
      `Вы действительно хотите ${actionText} «${target.name || target.namecompany || target.id}»?`,
    );

    if (!confirmed) return;

    try {
      setBlocking(true);

      const response = await axios.put(`${url}/${target.id}`, {
        ...target,
        status: newStatus,
      });

      if (type === "product") {
        setProducts((prev) =>
          prev.map((item) =>
            String(item.id) === String(target.id) ? response.data : item,
          ),
        );
      } else {
        setBusinesses((prev) =>
          prev.map((item) =>
            String(item.id) === String(target.id) ? response.data : item,
          ),
        );
      }

      alert(
        isBlocked
          ? `Блокировка ${targetName} снята`
          : `${targetName} успешно заблокирован`,
      );
    } catch (error) {
      console.log("Ошибка изменения статуса:", error);
      alert(`Не удалось изменить статус ${targetName}`);
    } finally {
      setBlocking(false);
    }
  };

  // ОТМЕТИТЬ ЖАЛОБУ КАК РАССМОТРЕННУЮ
  const markReviewed = async () => {
    if (!selectedComplaint || blocking) return;

    if (selectedComplaint.status === "Рассмотрено") {
      alert("Эта жалоба уже рассмотрена");
      return;
    }

    try {
      setBlocking(true);

      const response = await axios.put(
        `${COMPLAINTS_URL}/${selectedComplaint.id}`,
        {
          ...selectedComplaint,
          status: "Рассмотрено",
        },
      );

      setComplaints((prev) =>
        prev.map((item) =>
          String(item.id) === String(selectedComplaint.id)
            ? response.data
            : item,
        ),
      );

      setSelectedComplaint(response.data);
      alert("Жалоба отмечена как рассмотренная");
    } catch (error) {
      console.log("Ошибка обновления жалобы:", error);
      alert("Не удалось изменить статус жалобы");
    } finally {
      setBlocking(false);
    }
  };

  // ОБРАБОТКА ЗАЯВКИ НА СНЯТИЕ БЛОКИРОВКИ
  const handleUnblockRequest = async (action) => {
    if (!selectedUnblockBusiness || blocking) return;

    const business = selectedUnblockBusiness;

    if (business.status !== "Ожидание на снятие блока") {
      alert("Эта заявка уже обработана");
      return;
    }

    const newStatus = action === "reject" ? "Заблокирован" : "";

    const confirmed = window.confirm(
      action === "reject"
        ? "Оставить блокировку магазина?"
        : "Снять блокировку с магазина?",
    );

    if (!confirmed) return;

    try {
      setBlocking(true);

      const response = await axios.put(`${BUSINESS_URL}/${business.id}`, {
        ...business,
        status: newStatus,
      });

      setBusinesses((prev) =>
        prev.map((item) =>
          String(item.id) === String(business.id) ? response.data : item,
        ),
      );

      setSelectedUnblockBusiness(null);

      alert(
        action === "reject"
          ? "Блокировка магазина оставлена"
          : "Блокировка магазина снята",
      );
    } catch (error) {
      console.log("Ошибка обработки заявки:", error);
      alert("Не удалось обработать заявку");
    } finally {
      setBlocking(false);
    }
  };

  return (
    <AdminLayout>
      <div className="admin-complaints-page">
        <div className="admin-complaints-header">
          <div>
            <span>АДМИНИСТРИРОВАНИЕ</span>
            <h1>Жалобы</h1>
            <p>Проверяйте жалобы покупателей на товары и магазины</p>
          </div>

          <button
            className="admin-complaints-refresh"
            onClick={getData}
            disabled={loading}
          >
            <i className="fa-solid fa-rotate-right"></i> Обновить
          </button>
        </div>

        {/* ВКЛАДКИ */}
        <div className="admin-complaints-tabs">
          <button
            className={activeTab === "new" ? "active" : ""}
            onClick={() => setActiveTab("new")}
          >
            <i className="fa-regular fa-bell"></i>
            Новые
            <span>{newCount}</span>
          </button>

          <button
            className={activeTab === "blocked" ? "active" : ""}
            onClick={() => setActiveTab("blocked")}
          >
            <i className="fa-solid fa-ban"></i>
            Заблокированные
            <span>{blockedCount}</span>
          </button>

          <button
            className={activeTab === "unblock" ? "active" : ""}
            onClick={() => setActiveTab("unblock")}
          >
            <i className="fa-solid fa-lock-open"></i>
            Заявки на снятие
            <span>{unblockCount}</span>
          </button>
        </div>

        {/* ПОИСК */}
        <div className="admin-complaints-toolbar">
          <div className="admin-complaints-search">
            <i className="fa-solid fa-magnifying-glass"></i>

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по причине, телефону, товару или магазину..."
            />
          </div>

          <strong>
            {activeTab === "unblock"
              ? `Заявок: ${unblockCount}`
              : `Жалоб: ${filteredComplaints.length}`}
          </strong>
        </div>

        {/* ВКЛАДКА ЗАЯВОК НА СНЯТИЕ БЛОКИРОВКИ */}
        {activeTab === "unblock" ? (
          loading ? (
            <div className="admin-complaints-empty">Загрузка заявок...</div>
          ) : (
            (() => {
              const value = search.trim().toLowerCase();

              const unblockBusinesses = businesses.filter((business) => {
                if (business.status !== "Ожидание на снятие блока") {
                  return false;
                }

                if (!value) return true;

                const seller = users.find(
                  (item) => String(item.id) === String(business.userId),
                );

                return [
                  business.name,
                  business.adrescompany,
                  business.userId,
                  seller?.firstname,
                  seller?.lastname,
                  seller?.numberphone,
                ]
                  .filter(Boolean)
                  .join(" ")
                  .toLowerCase()
                  .includes(value);
              });

              return unblockBusinesses.length === 0 ? (
                <div className="admin-complaints-empty">
                  <i className="fa-regular fa-folder-open"></i>
                  <h3>Заявок нет</h3>
                  <p>Здесь появятся заявки магазинов на снятие блокировки.</p>
                </div>
              ) : (
                <div className="admin-complaints-list">
                  {unblockBusinesses.map((business) => {
                    const seller = users.find(
                      (item) => String(item.id) === String(business.userId),
                    );

                    return (
                      <button
                        className="admin-complaint-card"
                        key={business.id}
                        onClick={() => setSelectedUnblockBusiness(business)}
                      >
                        <div className="admin-complaint-card-top">
                          <span className="admin-complaint-label">
                            ЗАЯВКА НА СНЯТИЕ БЛОКИРОВКИ
                          </span>
                        </div>

                        <h3>{business.name || "Магазин без названия"}</h3>

                        <div className="admin-complaint-card-info">
                          <span>
                            <i className="fa-solid fa-user"></i>
                            {seller
                              ? `${seller.firstname || ""} ${seller.lastname || ""}`.trim() ||
                                "Продавец"
                              : "Продавец не найден"}
                          </span>

                          <span>
                            <i className="fa-solid fa-phone"></i>
                            {seller?.numberphone || "Телефон не указан"}
                          </span>

                          <span>
                            <i className="fa-solid fa-location-dot"></i>
                            {business.adrescompany || "Адрес не указан"}
                          </span>
                        </div>

                        <div className="admin-complaint-card-bottom">
                          <span>Рассмотреть заявку</span>
                          <i className="fa-solid fa-arrow-right"></i>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })()
          )
        ) : loading ? (
          <div className="admin-complaints-empty">Загрузка жалоб...</div>
        ) : filteredComplaints.length === 0 ? (
          <div className="admin-complaints-empty">
            <i className="fa-regular fa-folder-open"></i>

            <h3>
              {activeTab === "new"
                ? "Новых жалоб нет"
                : "Заблокированных жалоб нет"}
            </h3>

            <p>
              {activeTab === "new"
                ? "Новые жалобы покупателей появятся здесь."
                : "Здесь появятся жалобы, по которым заблокирован товар или магазин."}
            </p>
          </div>
        ) : (
          <div className="admin-complaints-list">
            {filteredComplaints.map((complaint) => {
              const { buyer, product, business } =
                getComplaintDetails(complaint);

              const productBlocked = product?.status === "Заблокирован";
              const businessBlocked = business?.status === "Заблокирован";

              return (
                <button
                  className="admin-complaint-card"
                  key={complaint.id}
                  onClick={() => setSelectedComplaint(complaint)}
                >
                  <div className="admin-complaint-card-top">
                    <span className="admin-complaint-label">
                      ЖАЛОБА #{complaint.id}
                    </span>

                    <span className="admin-complaint-date">
                      {formatDate(complaint.createdAt)}
                    </span>
                  </div>

                  <h3>{complaint.reason || "Причина не указана"}</h3>

                  <div className="admin-complaint-card-info">
                    <span>
                      <i className="fa-solid fa-user"></i>
                      {buyer
                        ? `${buyer.firstname || ""} ${buyer.lastname || ""}`.trim() ||
                          "Покупатель"
                        : `ID покупателя: ${complaint.userId}`}
                    </span>

                    <span>
                      <i className="fa-solid fa-phone"></i>
                      {complaint.numberphone ||
                        buyer?.numberphone ||
                        "Телефон не указан"}
                    </span>

                    <span>
                      <i className="fa-solid fa-box"></i>
                      {product?.name || `Товар ID: ${complaint.productId}`}
                    </span>

                    <span>
                      <i className="fa-solid fa-store"></i>
                      {business?.name || `Магазин ID: ${complaint.businessId}`}
                    </span>
                  </div>

                  <div className="admin-complaint-card-status">
                    {productBlocked && <span>Товар заблокирован</span>}
                    {businessBlocked && <span>Магазин заблокирован</span>}
                  </div>

                  <div className="admin-complaint-card-bottom">
                    <span>Посмотреть подробности</span>
                    <i className="fa-solid fa-arrow-right"></i>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* МОДАЛЬНОЕ ОКНО ЖАЛОБЫ */}
        {selectedComplaint &&
          (() => {
            const { buyer, product, business, seller } =
              getComplaintDetails(selectedComplaint);

            const productBlocked = product?.status === "Заблокирован";
            const businessBlocked = business?.status === "Заблокирован";

            return (
              <div
                className="admin-complaint-modal-overlay"
                onClick={() => !blocking && setSelectedComplaint(null)}
              >
                <div
                  className="admin-complaint-modal"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="admin-complaint-modal-header">
                    <div>
                      <span>ПРОВЕРКА ЖАЛОБЫ #{selectedComplaint.id}</span>
                      <h2>Подробности жалобы</h2>
                    </div>

                    <button
                      onClick={() => setSelectedComplaint(null)}
                      disabled={blocking}
                    >
                      <i className="fa-solid fa-xmark"></i>
                    </button>
                  </div>

                  <div className="admin-complaint-reason-box">
                    <span>Причина жалобы</span>
                    <strong>{selectedComplaint.reason || "Не указана"}</strong>
                    <small>{formatDate(selectedComplaint.createdAt)}</small>
                  </div>

                  <div className="admin-complaint-review-status">
                    <span>Статус проверки</span>
                    <strong>{selectedComplaint.status || "Новая"}</strong>
                  </div>

                  <div className="admin-complaint-details-grid">
                    <div className="admin-complaint-detail">
                      <span>Покупатель</span>
                      <strong>
                        {buyer
                          ? `${buyer.firstname || ""} ${buyer.lastname || ""}`.trim() ||
                            "Не указано"
                          : "Не найден"}
                      </strong>
                      <small>ID пользователя: {selectedComplaint.userId}</small>
                      <small>
                        Телефон:{" "}
                        {selectedComplaint.numberphone ||
                          buyer?.numberphone ||
                          "Не указан"}
                      </small>
                    </div>

                    <div className="admin-complaint-detail">
                      <span>Продавец</span>
                      <strong>
                        {seller
                          ? `${seller.firstname || ""} ${seller.lastname || ""}`.trim() ||
                            "Продавец"
                          : "Не найден"}
                      </strong>
                      <small>ID продавца: {selectedComplaint.sellerId}</small>
                      <small>
                        Телефон: {seller?.numberphone || "Не указан"}
                      </small>
                    </div>

                    <div className="admin-complaint-detail">
                      <span>Товар</span>
                      <strong>{product?.name || "Товар не найден"}</strong>
                      <small>ID товара: {selectedComplaint.productId}</small>
                      <small>Статус: {product?.status || "Не указан"}</small>

                      {product?.price !== undefined && (
                        <small>Цена: {product.price} сом</small>
                      )}
                    </div>

                    <div className="admin-complaint-detail">
                      <span>Магазин</span>
                      <strong>{business?.name || "Магазин не найден"}</strong>
                      <small>ID магазина: {selectedComplaint.businessId}</small>
                      <small>Статус: {business?.status || "Не указан"}</small>

                      {business?.adrescompany && (
                        <small>Адрес: {business.adrescompany}</small>
                      )}
                    </div>
                  </div>

                  <div className="admin-complaint-ids">
                    <span>Все данные из жалобы</span>
                    <p>userId: {selectedComplaint.userId}</p>
                    <p>numberphone: {selectedComplaint.numberphone || "—"}</p>
                    <p>productId: {selectedComplaint.productId}</p>
                    <p>businessId: {selectedComplaint.businessId}</p>
                    <p>sellerId: {selectedComplaint.sellerId}</p>
                  </div>

                  <div className="admin-complaint-actions">
                    <button
                      className={
                        productBlocked
                          ? "admin-complaint-unblock"
                          : "admin-complaint-block-product"
                      }
                      onClick={() => blockTarget("product")}
                      disabled={blocking || !product}
                    >
                      <i
                        className={
                          productBlocked
                            ? "fa-solid fa-lock-open"
                            : "fa-solid fa-box"
                        }
                      ></i>

                      {productBlocked
                        ? "Снять блокировку товара"
                        : "Заблокировать товар"}
                    </button>

                    <button
                      className={
                        businessBlocked
                          ? "admin-complaint-unblock"
                          : "admin-complaint-block-business"
                      }
                      onClick={() => blockTarget("business")}
                      disabled={blocking || !business}
                    >
                      <i
                        className={
                          businessBlocked
                            ? "fa-solid fa-lock-open"
                            : "fa-solid fa-store-slash"
                        }
                      ></i>

                      {businessBlocked
                        ? "Снять блокировку магазина"
                        : "Заблокировать магазин"}
                    </button>
                  </div>

                  <button
                    className="admin-complaint-reviewed-btn"
                    onClick={markReviewed}
                    disabled={
                      blocking || selectedComplaint.status === "Рассмотрено"
                    }
                  >
                    <i className="fa-solid fa-check"></i>

                    {selectedComplaint.status === "Рассмотрено"
                      ? "Жалоба рассмотрена"
                      : "Отметить как рассмотрено"}
                  </button>

                  <button
                    className="admin-complaint-close"
                    onClick={() => setSelectedComplaint(null)}
                    disabled={blocking}
                  >
                    Закрыть
                  </button>
                </div>
              </div>
            );
          })()}

        {/* МОДАЛЬНОЕ ОКНО ЗАЯВКИ НА СНЯТИЕ БЛОКИРОВКИ */}
        {selectedUnblockBusiness && (
          <div
            className="admin-complaint-modal-overlay"
            onClick={() => !blocking && setSelectedUnblockBusiness(null)}
          >
            <div
              className="admin-complaint-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="admin-complaint-modal-header">
                <div>
                  <span>ЗАЯВКА НА СНЯТИЕ БЛОКИРОВКИ</span>
                  <h2>Проверка магазина</h2>
                </div>

                <button
                  onClick={() => setSelectedUnblockBusiness(null)}
                  disabled={blocking}
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>

              <div className="admin-complaint-reason-box">
                <span>Название магазина</span>
                <strong>{selectedUnblockBusiness.name || "Не указано"}</strong>
              </div>

              <div className="admin-complaint-details-grid">
                <div className="admin-complaint-detail">
                  <span>ID магазина</span>
                  <strong>{selectedUnblockBusiness.id}</strong>
                </div>

                <div className="admin-complaint-detail">
                  <span>ID продавца</span>
                  <strong>{selectedUnblockBusiness.userId}</strong>
                </div>

                <div className="admin-complaint-detail">
                  <span>Адрес</span>
                  <strong>
                    {selectedUnblockBusiness.adrescompany || "Не указан"}
                  </strong>
                </div>

                <div className="admin-complaint-detail">
                  <span>Статус</span>
                  <strong>{selectedUnblockBusiness.status}</strong>
                </div>
              </div>

              <div className="admin-complaint-actions">
                <button
                  className="admin-complaint-block-business"
                  onClick={() => handleUnblockRequest("reject")}
                  disabled={blocking}
                >
                  <i className="fa-solid fa-ban"></i>
                  Оставить блокировку
                </button>

                <button
                  className="admin-complaint-unblock"
                  onClick={() => handleUnblockRequest("approve")}
                  disabled={blocking}
                >
                  <i className="fa-solid fa-lock-open"></i>
                  Снять блокировку
                </button>
              </div>

              <button
                className="admin-complaint-close"
                onClick={() => setSelectedUnblockBusiness(null)}
                disabled={blocking}
              >
                Закрыть
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

export default Complaints;
