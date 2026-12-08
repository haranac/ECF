import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AlertCircle,
  CalendarDays,
  Clock,
  CreditCard,
  MapPin,
  PawPrint,
  Plus,
  RefreshCw,
  Scissors,
} from "lucide-react";

import { supabase } from "../lib/supabase";

import Sidebar from "../utils/sidebar";
import MobileMenu from "../utils/mobileMenu";
import Card from "../utils/card";
import LoadingScreen from "../utils/loadingScreen";

import AppointmentForm from "./appointmentForm";
import SimulatedStripeCheckout from "./simulatedStripeCheckout";


function ClientDashboard({
  user,
  onLogout,
  onProfile,
}) {
  // =====================================================
  // ESTADOS
  // =====================================================

  const [
    mobileMenuOpen,
    setMobileMenuOpen,
  ] = useState(false);

  const [
    client,
    setClient,
  ] = useState(null);

  const [
    appointments,
    setAppointments,
  ] = useState([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    showAppointmentForm,
    setShowAppointmentForm,
  ] = useState(false);


  // =====================================================
  // OBTENER CLIENTE
  // =====================================================

  const loadClient =
    useCallback(
      async () => {
        if (!user?.id_usuario) {
          return null;
        }


        const {
          data,
          error: clientError,
        } = await supabase
          .from("clientes")
          .select(`
            id_cliente,
            id_usuario,
            nombre,
            telefono,
            email,
            colonia,
            direccion,
            latitud,
            longitud
          `)
          .eq(
            "id_usuario",
            user.id_usuario
          )
          .maybeSingle();


        if (clientError) {
          throw clientError;
        }


        setClient(
          data || null
        );


        return data || null;
      },
      [
        user?.id_usuario,
      ]
    );


  // =====================================================
  // OBTENER CITAS
  // =====================================================

  const loadAppointments =
    useCallback(
      async (
        clientData = client
      ) => {
        if (
          !clientData?.id_cliente
        ) {
          setAppointments([]);

          return;
        }


        const {
          data,
          error: appointmentsError,
        } = await supabase
          .from("citas")
          .select(`
            id_cita,
            id_cliente,
            id_mascota,
            id_usuario,
            fecha,
            hora,
            direccion_servicio,
            colonia,
            costo_visita,
            estado,
            notas,
            fecha_creacion,

            mascotas (
              id_mascota,
              nombre,
              especie,
              raza,
              tamano
            ),

            detalle_cita (
              id_detalle,
              id_servicio,
              cantidad,
              precio,

              servicios (
                id_servicio,
                nombre,
                descripcion
              )
            )
          `)
          .eq(
            "id_cliente",
            clientData.id_cliente
          )
          .order(
            "fecha",
            {
              ascending: true,
            }
          )
          .order(
            "hora",
            {
              ascending: true,
            }
          );


        if (appointmentsError) {
          throw appointmentsError;
        }


        console.log(
          "Citas encontradas:",
          data
        );


        setAppointments(
          data || []
        );
      },
      [
        client,
      ]
    );


  // =====================================================
  // CARGAR DASHBOARD
  // =====================================================

  const loadDashboard =
    useCallback(
      async ({
        showMainLoading = false,
      } = {}) => {
        if (
          !user?.id_usuario
        ) {
          setError(
            "No fue posible identificar al usuario."
          );

          setLoading(false);

          return;
        }


        try {
          if (showMainLoading) {
            setLoading(true);
          } else {
            setRefreshing(true);
          }


          setError("");


          // =============================================
          // CLIENTE
          // =============================================

          const clientData =
            await loadClient();


          // =============================================
          // CITAS
          // =============================================

          await loadAppointments(
            clientData
          );

        } catch (
          loadError
        ) {
          console.error(
            "Error cargando dashboard:",
            loadError
          );


          setError(
            loadError.message ||
            "No fue posible cargar tus citas."
          );

        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [
        user?.id_usuario,
        loadClient,
        loadAppointments,
      ]
    );


  // =====================================================
  // CARGA INICIAL
  // =====================================================

  useEffect(() => {
    loadDashboard({
      showMainLoading:
        true,
    });
  }, [
    user?.id_usuario,
  ]);


  // =====================================================
  // CITA CREADA
  // =====================================================

  const handleAppointmentCreated =
    async () => {
      try {
        // Volvemos a consultar el cliente por si
        // su información cambió.

        const clientData =
          await loadClient();


        await loadAppointments(
          clientData
        );

      } catch (
        refreshError
      ) {
        console.error(
          "Error actualizando citas:",
          refreshError
        );


        setError(
          "La cita fue registrada, pero no fue posible actualizar la lista."
        );
      }
    };


  // =====================================================
  // ABRIR AGENDAMIENTO
  // =====================================================

  const handleOpenAppointment =
    () => {
      setError("");


      if (!client) {
        setError(
          "Primero completa tu perfil de cliente antes de agendar una cita."
        );

        return;
      }


      setShowAppointmentForm(
        true
      );
    };


  // =====================================================
  // CERRAR AGENDAMIENTO
  // =====================================================

  const handleCloseAppointment =
    () => {
      setShowAppointmentForm(
        false
      );
    };


  // =====================================================
  // PERFIL
  // =====================================================

  const handleProfile =
    () => {
      setMobileMenuOpen(
        false
      );

      onProfile?.();
    };


  // =====================================================
  // LOGOUT
  // =====================================================

  const handleLogout =
    () => {
      setMobileMenuOpen(
        false
      );

      onLogout?.();
    };


  // =====================================================
  // CITAS PRÓXIMAS
  // =====================================================

  const upcomingAppointments =
    useMemo(
      () =>
        appointments.filter(
          (appointment) =>
            appointment.estado !==
              "CANCELADA" &&
            appointment.estado !==
              "COMPLETADA"
        ),
      [
        appointments,
      ]
    );


  // =====================================================
  // HISTORIAL
  // =====================================================

  const appointmentHistory =
    useMemo(
      () =>
        appointments.filter(
          (appointment) =>
            appointment.estado ===
              "CANCELADA" ||
            appointment.estado ===
              "COMPLETADA"
        ),
      [
        appointments,
      ]
    );


  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <LoadingScreen />
    );
  }


  // =====================================================
  // INTERFAZ
  // =====================================================

  return (
    <div
      className="
        min-h-screen
        bg-canwash-background
      "
    >

      {/* =================================================
          SIDEBAR
      ================================================== */}

      <Sidebar
        user={
          user
        }

        view="citas"

        isOpen={
          mobileMenuOpen
        }

        onChangeView={() =>
          setMobileMenuOpen(
            false
          )
        }

        onProfile={
          handleProfile
        }

        onLogout={
          handleLogout
        }
      />


      {/* =================================================
          MOBILE MENU
      ================================================== */}

      <MobileMenu
        isOpen={
          mobileMenuOpen
        }

        onToggle={() =>
          setMobileMenuOpen(
            (current) =>
              !current
          )
        }

        onClose={() =>
          setMobileMenuOpen(
            false
          )
        }
      />


      {/* =================================================
          CONTENIDO
      ================================================== */}

      <main
        className="
          min-h-screen

          px-4
          pb-24

          sm:px-6

          md:ml-20
          md:px-6
          md:pb-12

          lg:ml-64
          lg:px-9
        "
      >

        {/* ===============================================
            TOPBAR
        ================================================ */}

        <header
          className="
            flex
            min-h-24
            flex-col
            justify-center
            gap-4

            py-4

            sm:flex-row
            sm:items-center
            sm:justify-between
          "
        >

          <div>

            <span
              className="
                text-[10px]
                font-bold
                tracking-[0.2em]

                text-canwash-muted
              "
            >
              CAN WASH
            </span>


            <h1
              className="
                mt-1

                text-2xl
                font-bold

                text-canwash-dark
              "
            >
              Mis citas
            </h1>


            <p
              className="
                mt-1

                text-sm

                text-canwash-muted
              "
            >
              Administra los servicios
              programados para tus
              mascotas.
            </p>

          </div>


          {/* =============================================
              ACCIONES
          ============================================== */}

          <div
            className="
              flex
              flex-wrap
              items-center
              gap-3
            "
          >

            {/* ACTUALIZAR */}

            <button
              type="button"

              onClick={() =>
                loadDashboard()
              }

              disabled={
                refreshing
              }

              className="
                flex
                items-center
                justify-center
                gap-2

                rounded-xl

                border
                border-canwash-light

                bg-white/80

                px-4
                py-3

                text-sm
                font-semibold

                text-canwash-dark

                transition

                hover:bg-white

                disabled:
                cursor-not-allowed

                disabled:
                opacity-60
              "
            >

              <RefreshCw
                size={18}

                className={
                  refreshing
                    ? "animate-spin"
                    : ""
                }
              />


              <span>
                {refreshing
                  ? "Actualizando..."
                  : "Actualizar"}
              </span>

            </button>


            {/* AGENDAR */}

            <button
              type="button"

              onClick={
                handleOpenAppointment
              }

              className="
                flex
                items-center
                justify-center
                gap-2

                rounded-xl

                bg-canwash

                px-5
                py-3

                text-sm
                font-semibold
                text-white

                shadow-lg
                shadow-canwash/20

                transition

                hover:-translate-y-0.5
                hover:bg-[#7899A4]
                hover:shadow-xl
              "
            >

              <Plus
                size={18}
              />

              Agendar cita

            </button>

          </div>

        </header>


        {/* ===============================================
            ERROR
        ================================================ */}

        {error && (
          <div
            role="alert"

            className="
              mb-5

              flex
              items-start
              gap-3

              rounded-xl

              border
              border-red-200

              bg-red-50/80

              p-4

              text-sm
              text-red-700
            "
          >

            <AlertCircle
              size={19}

              className="
                mt-0.5
                shrink-0
              "
            />


            <span>
              {error}
            </span>

          </div>
        )}


        {/* ===============================================
            RESUMEN
        ================================================ */}

        <div
          className="
            mb-6

            grid
            grid-cols-1
            gap-4

            sm:grid-cols-3
          "
        >

          <SummaryCard
            icon={
              <CalendarDays
                size={22}
              />
            }

            label="Total de citas"

            value={
              appointments.length
            }
          />


          <SummaryCard
            icon={
              <Clock
                size={22}
              />
            }

            label="Próximas"

            value={
              upcomingAppointments
                .length
            }
          />


          <SummaryCard
            icon={
              <PawPrint
                size={22}
              />
            }

            label="Finalizadas"

            value={
              appointmentHistory
                .filter(
                  (appointment) =>
                    appointment.estado ===
                    "COMPLETADA"
                )
                .length
            }
          />

        </div>


        {/* ===============================================
            PRÓXIMAS CITAS
        ================================================ */}

        <Card
          opacity={85}
        >

          <div
            className="
              flex
              flex-col
              gap-4

              sm:flex-row
              sm:items-center
              sm:justify-between
            "
          >

            <div>

              <h2
                className="
                  text-xl
                  font-bold

                  text-canwash-dark
                "
              >
                Mis citas
              </h2>


              <p
                className="
                  mt-1

                  text-sm

                  text-canwash-muted
                "
              >
                Consulta los servicios
                programados para tus
                mascotas.
              </p>

            </div>


            {upcomingAppointments
              .length > 0 && (
              <button
                type="button"

                onClick={
                  handleOpenAppointment
                }

                className="
                  inline-flex
                  items-center
                  gap-2

                  text-sm
                  font-semibold

                  text-canwash

                  transition

                  hover:text-canwash-dark
                "
              >

                <Plus
                  size={17}
                />

                Nueva cita

              </button>
            )}

          </div>


          {/* =============================================
              SIN CITAS
          ============================================== */}

          {upcomingAppointments
            .length === 0 ? (
            <EmptyAppointments
              onCreate={
                handleOpenAppointment
              }
            />

          ) : (
            // ===========================================
            // LISTA DE CITAS
            // ===========================================

            <div
              className="
                mt-7

                grid
                grid-cols-1
                gap-4

                xl:grid-cols-2
              "
            >

              {upcomingAppointments
                .map(
                  (
                    appointment
                  ) => (
                    <AppointmentCard
                      key={
                        appointment
                          .id_cita
                      }

                      appointment={
                        appointment
                      }
                    />
                  )
                )}

            </div>
          )}

        </Card>


        {/* ===============================================
            HISTORIAL
        ================================================ */}

        {appointmentHistory
          .length > 0 && (
          <div
            className="
              mt-6
            "
          >

            <Card
              opacity={75}
            >

              <h2
                className="
                  text-lg
                  font-bold

                  text-canwash-dark
                "
              >
                Historial
              </h2>


              <p
                className="
                  mt-1

                  text-sm

                  text-canwash-muted
                "
              >
                Citas completadas o
                canceladas.
              </p>


              <div
                className="
                  mt-5

                  grid
                  grid-cols-1
                  gap-4

                  xl:grid-cols-2
                "
              >

                {appointmentHistory
                  .map(
                    (
                      appointment
                    ) => (
                      <AppointmentCard
                        key={
                          appointment
                            .id_cita
                        }

                        appointment={
                          appointment
                        }
                      />
                    )
                  )}

              </div>

            </Card>

          </div>
        )}

      </main>


      {/* =================================================
          AGENDAR CITA
      ================================================== */}

      {showAppointmentForm && (
        <AppointmentForm
          user={
            user
          }

          onClose={
            handleCloseAppointment
          }

          onCreated={
            handleAppointmentCreated
          }
        />
      )}

    </div>
  );
}


// =========================================================
// TARJETA RESUMEN
// =========================================================

function SummaryCard({
  icon,
  label,
  value,
}) {
  return (
    <div
      className="
        flex
        items-center
        gap-4

        rounded-2xl

        border
        border-white/60

        bg-white/70

        p-5

        shadow-sm

        backdrop-blur-sm
      "
    >

      <div
        className="
          grid
          h-12
          w-12
          shrink-0
          place-items-center

          rounded-xl

          bg-canwash-light

          text-canwash-dark
        "
      >
        {icon}
      </div>


      <div>

        <span
          className="
            block

            text-xs
            font-semibold

            text-canwash-muted
          "
        >
          {label}
        </span>


        <strong
          className="
            mt-1
            block

            text-2xl

            text-canwash-dark
          "
        >
          {value}
        </strong>

      </div>

    </div>
  );
}


// =========================================================
// SIN CITAS
// =========================================================

function EmptyAppointments({
  onCreate,
}) {
  return (
    <div
      className="
        flex
        min-h-[300px]
        flex-col
        items-center
        justify-center

        py-10

        text-center
      "
    >

      <div
        className="
          grid
          h-16
          w-16
          place-items-center

          rounded-2xl

          bg-canwash-light/60

          text-canwash
        "
      >
        <CalendarDays
          size={32}
        />
      </div>


      <h3
        className="
          mt-5

          text-lg
          font-bold

          text-canwash-dark
        "
      >
        No tienes citas
      </h3>


      <p
        className="
          mt-2
          max-w-md

          text-sm
          leading-6

          text-canwash-muted
        "
      >
        Agenda un servicio para una de
        tus mascotas y aparecerá aquí.
      </p>


      <button
        type="button"

        onClick={
          onCreate
        }

        className="
          mt-6

          flex
          items-center
          justify-center
          gap-2

          rounded-xl

          bg-canwash

          px-5
          py-3

          text-sm
          font-semibold
          text-white

          shadow-lg
          shadow-canwash/20

          transition

          hover:-translate-y-0.5
          hover:bg-[#7899A4]
        "
      >

        <Plus
          size={18}
        />

        Agendar mi primera cita

      </button>

    </div>
  );
}


// =========================================================
// TARJETA DE CITA
// =========================================================

function AppointmentCard({
  appointment,
}) {
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paidSimulated, setPaidSimulated] = useState(false);
  const mascota =
    appointment.mascotas;


  const detalles =
    appointment.detalle_cita ||
    [];


  // =====================================================
  // COSTO DE SERVICIOS
  // =====================================================

  const servicesTotal =
    detalles.reduce(
      (
        total,
        detail
      ) => {
        const quantity =
          Number(
            detail.cantidad ||
            1
          );


        const price =
          Number(
            detail.precio ||
            0
          );


        return (
          total +
          quantity * price
        );
      },
      0
    );


  // =====================================================
  // COSTO VISITA
  // =====================================================

  const visitCost =
    Number(
      appointment
        .costo_visita ||
      0
    );


  // =====================================================
  // TOTAL
  // =====================================================

  const total =
    servicesTotal +
    visitCost;
  const balance = paidSimulated ? 0 : total;


  // =====================================================
  // FECHA
  // =====================================================

  const formattedDate =
    formatDate(
      appointment.fecha
    );


  // =====================================================
  // HORA
  // =====================================================

  const formattedTime =
    formatTime(
      appointment.hora
    );


  return (
    <article
      className="
        overflow-hidden

        rounded-2xl

        border
        border-canwash-light

        bg-white/80

        shadow-sm

        transition

        hover:-translate-y-0.5
        hover:shadow-md
      "
    >

      {/* =================================================
          CABECERA
      ================================================== */}

      <div
        className="
          flex
          items-start
          justify-between
          gap-4

          border-b
          border-canwash-light/70

          p-5
        "
      >

        <div
          className="
            flex
            min-w-0
            items-center
            gap-3
          "
        >

          <div
            className="
              grid
              h-12
              w-12
              shrink-0
              place-items-center

              rounded-xl

              bg-canwash-light

              text-canwash-dark
            "
          >
            <PawPrint
              size={23}
            />
          </div>


          <div
            className="
              min-w-0
            "
          >

            <h3
              className="
                truncate

                text-base
                font-bold

                text-canwash-dark
              "
            >
              {mascota?.nombre ||
                "Mascota"}
            </h3>


            <p
              className="
                mt-0.5

                text-xs

                text-canwash-muted
              "
            >
              {mascota?.especie ||
                "Sin especie"}

              {mascota?.raza
                ? ` · ${mascota.raza}`
                : ""}
            </p>

          </div>

        </div>


        <AppointmentStatus
          status={
            appointment.estado
          }
        />

      </div>


      {/* =================================================
          CONTENIDO
      ================================================== */}

      <div
        className="
          p-5
        "
      >

        {/* FECHA */}

        <div
          className="
            grid
            grid-cols-1
            gap-3

            sm:grid-cols-2
          "
        >

          <AppointmentInfo
            icon={
              <CalendarDays
                size={17}
              />
            }

            label="Fecha"

            value={
              formattedDate
            }
          />


          <AppointmentInfo
            icon={
              <Clock
                size={17}
              />
            }

            label="Hora"

            value={
              formattedTime
            }
          />

        </div>


        {/* =================================================
            SERVICIOS
        ================================================== */}

        <div
          className="
            mt-5
          "
        >

          <div
            className="
              flex
              items-center
              gap-2

              text-canwash
            "
          >

            <Scissors
              size={17}
            />


            <span
              className="
                text-xs
                font-bold
                uppercase
                tracking-wide
              "
            >
              Servicios
            </span>

          </div>


          {detalles.length > 0 ? (
            <div
              className="
                mt-3

                space-y-2
              "
            >

              {detalles.map(
                (
                  detail
                ) => (
                  <div
                    key={
                      detail.id_detalle
                    }

                    className="
                      flex
                      items-center
                      justify-between
                      gap-3

                      rounded-lg

                      bg-canwash-background/70

                      px-3
                      py-2.5
                    "
                  >

                    <span
                      className="
                        text-sm
                        font-medium

                        text-canwash-dark
                      "
                    >
                      {detail
                        .servicios
                        ?.nombre ||
                        "Servicio"}
                    </span>


                    <span
                      className="
                        shrink-0

                        text-sm
                        font-semibold

                        text-canwash
                      "
                    >
                      $
                      {Number(
                        detail.precio ||
                        0
                      ).toFixed(
                        2
                      )}
                    </span>

                  </div>
                )
              )}

            </div>

          ) : (
            <p
              className="
                mt-2

                text-sm

                text-canwash-muted
              "
            >
              Sin servicios registrados.
            </p>
          )}

        </div>


        {/* =================================================
            DIRECCIÓN
        ================================================== */}

        {(
          appointment
            .direccion_servicio ||
          appointment.colonia
        ) && (
          <div
            className="
              mt-5

              flex
              items-start
              gap-3

              rounded-xl

              bg-canwash-background/60

              p-4
            "
          >

            <MapPin
              size={18}

              className="
                mt-0.5
                shrink-0

                text-canwash
              "
            />


            <div>

              <span
                className="
                  block

                  text-[10px]
                  font-semibold
                  uppercase

                  text-canwash-muted
                "
              >
                Domicilio
              </span>


              {appointment
                .direccion_servicio && (
                <p
                  className="
                    mt-1

                    text-sm

                    text-canwash-dark
                  "
                >
                  {
                    appointment
                      .direccion_servicio
                  }
                </p>
              )}


              {appointment
                .colonia && (
                <p
                  className="
                    mt-0.5

                    text-xs

                    text-canwash-muted
                  "
                >
                  {
                    appointment
                      .colonia
                  }
                </p>
              )}

            </div>

          </div>
        )}


        {/* =================================================
            NOTAS
        ================================================== */}

        {appointment.notas && (
          <div
            className="
              mt-4

              rounded-xl

              border
              border-canwash-light/60

              px-4
              py-3
            "
          >

            <span
              className="
                text-[10px]
                font-semibold
                uppercase

                text-canwash-muted
              "
            >
              Notas
            </span>


            <p
              className="
                mt-1

                text-sm
                leading-6

                text-canwash-dark
              "
            >
              {appointment.notas}
            </p>

          </div>
        )}


        {/* =================================================
            TOTAL
        ================================================== */}

        <div
          className="
            mt-5

            flex
            items-end
            justify-between
            gap-4

            border-t
            border-canwash-light

            pt-4
          "
        >

          <div>

            {visitCost > 0 && (
              <span
                className="
                  block

                  text-xs

                  text-canwash-muted
                "
              >
                Visita: $
                {visitCost.toFixed(
                  2
                )}
              </span>
            )}


            <span
              className="
                mt-1
                block

                text-xs
                font-semibold

                text-canwash-muted
              "
            >
              Total estimado
            </span>

          </div>


          <strong
            className="
              text-xl

              text-canwash-dark
            "
          >
            $
            {total.toFixed(
              2
            )}
          </strong>

        </div>

        {!paidSimulated && !["CANCELADA", "COMPLETADA"].includes(appointment.estado) && (
          <button
            type="button"
            onClick={() => setPaymentOpen(true)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-canwash-dark px-4 py-3 text-sm font-semibold text-white transition hover:bg-canwash"
          >
            <CreditCard size={17} />
            Pagar saldo con Stripe (simulado)
          </button>
        )}
        {paidSimulated && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            Pago simulado aprobado · saldo pendiente: ${balance.toFixed(2)} MXN
          </p>
        )}

      </div>

      {paymentOpen && (
        <SimulatedStripeCheckout
          amount={balance}
          onClose={() => setPaymentOpen(false)}
          onPaid={() => setPaidSimulated(true)}
        />
      )}

    </article>
  );
}


// =========================================================
// INFORMACIÓN DE CITA
// =========================================================

function AppointmentInfo({
  icon,
  label,
  value,
}) {
  return (
    <div
      className="
        flex
        items-center
        gap-3

        rounded-xl

        bg-canwash-background/70

        p-3
      "
    >

      <div
        className="
          grid
          h-9
          w-9
          shrink-0
          place-items-center

          rounded-lg

          bg-white

          text-canwash
        "
      >
        {icon}
      </div>


      <div>

        <span
          className="
            block

            text-[9px]
            font-semibold
            uppercase

            text-canwash-muted
          "
        >
          {label}
        </span>


        <strong
          className="
            mt-0.5
            block

            text-sm

            text-canwash-dark
          "
        >
          {value}
        </strong>

      </div>

    </div>
  );
}


// =========================================================
// ESTADO
// =========================================================

function AppointmentStatus({
  status,
}) {
  const normalized =
    status ||
    "PENDIENTE";


  const styles = {
    PENDIENTE:
      "bg-amber-100 text-amber-700",

    CONFIRMADA:
      "bg-blue-100 text-blue-700",

    EN_PROCESO:
      "bg-violet-100 text-violet-700",

    COMPLETADA:
      "bg-emerald-100 text-emerald-700",

    CANCELADA:
      "bg-red-100 text-red-700",

    REPROGRAMADA:
      "bg-orange-100 text-orange-700",
  };


  const labels = {
    PENDIENTE:
      "Pendiente",

    CONFIRMADA:
      "Confirmada",

    EN_PROCESO:
      "En proceso",

    COMPLETADA:
      "Completada",

    CANCELADA:
      "Cancelada",

    REPROGRAMADA:
      "Reprogramada",
  };


  return (
    <span
      className={`
        shrink-0

        rounded-full

        px-3
        py-1.5

        text-[10px]
        font-bold
        uppercase
        tracking-wide

        ${
          styles[
            normalized
          ] ||
          styles.PENDIENTE
        }
      `}
    >
      {labels[
        normalized
      ] ||
        normalized}
    </span>
  );
}


// =========================================================
// FECHA
// =========================================================

function formatDate(
  date
) {
  if (!date) {
    return "Sin fecha";
  }


  // Evita problemas de zona horaria
  // interpretando manualmente YYYY-MM-DD.

  const [
    year,
    month,
    day,
  ] =
    date
      .split("-")
      .map(Number);


  if (
    !year ||
    !month ||
    !day
  ) {
    return date;
  }


  const localDate =
    new Date(
      year,
      month - 1,
      day
    );


  return new Intl
    .DateTimeFormat(
      "es-MX",
      {
        day:
          "numeric",

        month:
          "long",

        year:
          "numeric",
      }
    )
    .format(
      localDate
    );
}


// =========================================================
// HORA
// =========================================================

function formatTime(
  time
) {
  if (!time) {
    return "Sin hora";
  }


  const [
    hoursString,
    minutesString,
  ] =
    time.split(":");


  const hours =
    Number(
      hoursString
    );

  const minutes =
    Number(
      minutesString
    );


  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes)
  ) {
    return time;
  }


  const date =
    new Date();


  date.setHours(
    hours,
    minutes,
    0,
    0
  );


  return new Intl
    .DateTimeFormat(
      "es-MX",
      {
        hour:
          "numeric",

        minute:
          "2-digit",

        hour12:
          true,
      }
    )
    .format(
      date
    );
}


export default ClientDashboard;
