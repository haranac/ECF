import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Home,
  LoaderCircle,
  MapPin,
  Navigation,
  PawPrint,
  Route,
  Scissors,
  X,
} from "lucide-react";

import { supabase } from "../lib/supabase";


// =========================================================
// DIRECCIÓN CAN WASH
// =========================================================

const CAN_WASH_ADDRESS =
  "Av. República No. 5 privada del Heroico Colegio Militar, Barrio de Sta Ana, 24050 San Francisco de Campeche, Campeche, México";


// =========================================================
// COSTO DE VISITA
//
// Can Wash cobra $10 MXN por cada kilómetro recorrido.
// Ejemplo:
// 1.95 km × $10 = $19.50
// =========================================================

const PRICE_PER_KM = 10;


function calculateVisitCost(distanceKm) {
  const distance =
    Number(distanceKm);


  if (
    !Number.isFinite(distance) ||
    distance <= 0
  ) {
    return 0;
  }


  return Number(
    (
      distance *
      PRICE_PER_KM
    ).toFixed(2)
  );
}


// =========================================================
// COMPONENTE
// =========================================================

function AppointmentForm({
  user,
  onClose,
  onCreated,
}) {
  // =====================================================
  // DATOS
  // =====================================================

  const [
    client,
    setClient,
  ] = useState(null);

  const [
    pets,
    setPets,
  ] = useState([]);

  const [
    services,
    setServices,
  ] = useState([]);

  const [
    servicePrices,
    setServicePrices,
  ] = useState([]);


  // =====================================================
  // RUTA
  // =====================================================

  const [
    routeInfo,
    setRouteInfo,
  ] = useState(null);

  const [
    calculatingRoute,
    setCalculatingRoute,
  ] = useState(false);


  // =====================================================
  // FORMULARIO
  // =====================================================

  const [
    form,
    setForm,
  ] = useState({
    id_mascota: "",
    fecha: "",
    hora: "",
    direccion_servicio: "",
    colonia: "",
    notas: "",
    servicios: [],
  });


  // =====================================================
  // ESTADOS
  // =====================================================

  const [
    loadingData,
    setLoadingData,
  ] = useState(true);

  const [
    saving,
    setSaving,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    success,
    setSuccess,
  ] = useState("");


  // =====================================================
  // FECHA MÍNIMA
  // =====================================================

  const today = useMemo(
    () => {
      const now =
        new Date();

      const year =
        now.getFullYear();

      const month =
        String(
          now.getMonth() + 1
        ).padStart(
          2,
          "0"
        );

      const day =
        String(
          now.getDate()
        ).padStart(
          2,
          "0"
        );


      return `${year}-${month}-${day}`;
    },
    []
  );


  // =====================================================
  // NOMINATIM
  // =====================================================

  async function getCanWashLocation() {
    const searchNominatim =
      async (
        searchParams
      ) => {
        const params =
          new URLSearchParams({
            ...searchParams,

            format:
              "jsonv2",

            limit:
              "5",

            countrycodes:
              "mx",

            addressdetails:
              "1",
          });


        const response =
          await fetch(
            `https://nominatim.openstreetmap.org/search?${params.toString()}`,
            {
              headers: {
                Accept:
                  "application/json",

                "Accept-Language":
                  "es-MX,es;q=0.9",
              },
            }
          );


        if (!response.ok) {
          throw new Error(
            "No fue posible consultar Nominatim."
          );
        }


        const data =
          await response.json();


        return Array.isArray(data)
          ? data
          : [];
      };


    // ===================================================
    // INTENTO 1
    // ===================================================

    let results =
      await searchNominatim({
        q:
          "Avenida Republica 5, Santa Ana, San Francisco de Campeche, Campeche, 24050, Mexico",
      });


    // ===================================================
    // INTENTO 2
    // ===================================================

    if (
      results.length === 0
    ) {
      results =
        await searchNominatim({
          q:
            "Avenida Republica, Santa Ana, San Francisco de Campeche, Campeche, Mexico",
        });
    }


    // ===================================================
    // INTENTO 3
    // ===================================================

    if (
      results.length === 0
    ) {
      results =
        await searchNominatim({
          street:
            "Avenida Republica",

          city:
            "San Francisco de Campeche",

          state:
            "Campeche",

          country:
            "Mexico",

          postalcode:
            "24050",
        });
    }


    // ===================================================
    // INTENTO 4
    // ===================================================

    if (
      results.length === 0
    ) {
      results =
        await searchNominatim({
          q:
            "Avenida Republica, Campeche, Campeche, Mexico",
        });
    }


    // ===================================================
    // INTENTO 5
    // ===================================================

    if (
      results.length === 0
    ) {
      results =
        await searchNominatim({
          q:
            "Santa Ana, San Francisco de Campeche, Campeche, Mexico",
        });
    }


    // ===================================================
    // NO ENCONTRADO
    // ===================================================

    if (
      results.length === 0
    ) {
      throw new Error(
        "No fue posible localizar Can Wash."
      );
    }


    // ===================================================
    // RESULTADO
    // ===================================================

    const result =
      results[0];


    const latitude =
      Number(
        result.lat
      );


    const longitude =
      Number(
        result.lon
      );


    if (
      !Number.isFinite(
        latitude
      ) ||
      !Number.isFinite(
        longitude
      )
    ) {
      throw new Error(
        "Nominatim devolvió coordenadas inválidas."
      );
    }


    return {
      latitude,
      longitude,

      displayName:
        result.display_name ||
        CAN_WASH_ADDRESS,
    };
  }


  // =====================================================
  // CALCULAR RUTA CON OSRM
  // =====================================================

  async function calculateRoute(
    latitude,
    longitude
  ) {
    if (
      !Number.isFinite(
        latitude
      ) ||
      !Number.isFinite(
        longitude
      )
    ) {
      return null;
    }


    try {
      setCalculatingRoute(
        true
      );


      // ===============================================
      // ORIGEN CAN WASH
      // ===============================================

      const origin =
        await getCanWashLocation();


      // ===============================================
      // OSRM UTILIZA:
      //
      // longitud,latitud
      // ===============================================

      const coordinates =
        `${origin.longitude},${origin.latitude};` +
        `${longitude},${latitude}`;


      const url =
        "https://router.project-osrm.org" +
        "/route/v1/driving/" +
        coordinates +
        "?overview=false" +
        "&steps=false";


      const response =
        await fetch(
          url
        );


      if (!response.ok) {
        throw new Error(
          "No fue posible consultar el servicio de rutas."
        );
      }


      const data =
        await response.json();


      if (
        data.code !== "Ok" ||
        !data.routes?.length
      ) {
        throw new Error(
          "No se encontró una ruta hasta el domicilio."
        );
      }


      const route =
        data.routes[0];


      // ===============================================
      // DISTANCIA
      // ===============================================

      const distanceKm =
        Number(
          route.distance
        ) / 1000;


      // ===============================================
      // TIEMPO
      // ===============================================

      const durationMinutes =
        Math.ceil(
          Number(
            route.duration
          ) / 60
        );


      // ===============================================
      // COSTO
      //
      // $10 POR KM
      // ===============================================

      const visitCost =
        calculateVisitCost(
          distanceKm
        );


      const result = {
        distanceMeters:
          Number(
            route.distance
          ),

        distanceKm,

        durationMinutes,

        visitCost,

        origin,
      };


      console.log(
        "Ruta calculada:",
        result
      );


      console.log(
        `${distanceKm.toFixed(
          2
        )} km × $${PRICE_PER_KM}/km = $${visitCost.toFixed(
          2
        )}`
      );


      setRouteInfo(
        result
      );


      return result;

    } finally {
      setCalculatingRoute(
        false
      );
    }
  }


  // =====================================================
  // CARGAR INFORMACIÓN
  // =====================================================

  useEffect(() => {
    let cancelled =
      false;


    const loadData =
      async () => {
        if (
          !user?.id_usuario
        ) {
          setError(
            "No fue posible identificar al usuario."
          );

          setLoadingData(
            false
          );

          return;
        }


        try {
          setLoadingData(
            true
          );

          setError("");


          // =============================================
          // CLIENTE
          // =============================================

          const {
            data:
              clientData,

            error:
              clientError,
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


          if (
            clientError
          ) {
            throw clientError;
          }


          if (
            !clientData
          ) {
            throw new Error(
              "Primero debes completar tu perfil de cliente."
            );
          }


          if (cancelled) {
            return;
          }


          setClient(
            clientData
          );


          // =============================================
          // DIRECCIÓN PREDETERMINADA
          // =============================================

          setForm(
            (current) => ({
              ...current,

              direccion_servicio:
                clientData.direccion ||
                "",

              colonia:
                clientData.colonia ||
                "",
            })
          );


          // =============================================
          // MASCOTAS / SERVICIOS / PRECIOS
          // =============================================

          const [
            petsResult,
            servicesResult,
            pricesResult,
          ] =
            await Promise.all([
              supabase
                .from("mascotas")
                .select(`
                  id_mascota,
                  id_cliente,
                  nombre,
                  especie,
                  raza,
                  tamano,
                  peso_kg
                `)
                .eq(
                  "id_cliente",
                  clientData.id_cliente
                )
                .order(
                  "nombre",
                  {
                    ascending:
                      true,
                  }
                ),

              supabase
                .from("servicios")
                .select(`
                  id_servicio,
                  nombre,
                  descripcion,
                  precio_base,
                  activo
                `)
                .eq(
                  "activo",
                  true
                )
                .order(
                  "nombre",
                  {
                    ascending:
                      true,
                  }
                ),

              supabase
                .from(
                  "precios_servicio"
                )
                .select(`
                  id_precio,
                  id_servicio,
                  especie,
                  tamano,
                  precio
                `),
            ]);


          if (
            petsResult.error
          ) {
            throw petsResult.error;
          }


          if (
            servicesResult.error
          ) {
            throw servicesResult.error;
          }


          if (
            pricesResult.error
          ) {
            throw pricesResult.error;
          }


          if (cancelled) {
            return;
          }


          setPets(
            petsResult.data ||
            []
          );


          setServices(
            servicesResult.data ||
            []
          );


          setServicePrices(
            pricesResult.data ||
            []
          );


          // =============================================
          // CALCULAR RUTA
          // =============================================

          if (
            clientData.latitud != null &&
            clientData.longitud != null
          ) {
            try {
              await calculateRoute(
                Number(
                  clientData.latitud
                ),

                Number(
                  clientData.longitud
                )
              );

            } catch (
              routeError
            ) {
              console.error(
                "No fue posible calcular la ruta:",
                routeError
              );
            }
          }

        } catch (
          loadError
        ) {
          console.error(
            "Error cargando formulario:",
            loadError
          );


          if (
            !cancelled
          ) {
            setError(
              loadError.message ||
              "No fue posible cargar la información."
            );
          }

        } finally {
          if (
            !cancelled
          ) {
            setLoadingData(
              false
            );
          }
        }
      };


    loadData();


    return () => {
      cancelled =
        true;
    };

  }, [
    user?.id_usuario,
  ]);


  // =====================================================
  // MASCOTA SELECCIONADA
  // =====================================================

  const selectedPet =
    useMemo(
      () =>
        pets.find(
          (pet) =>
            String(
              pet.id_mascota
            ) ===
            String(
              form.id_mascota
            )
        ) ||
        null,
      [
        pets,
        form.id_mascota,
      ]
    );


  // =====================================================
  // PRECIO SERVICIO
  // =====================================================

  const getServicePrice =
    (service) => {
      if (!service) {
        return 0;
      }


      if (!selectedPet) {
        return Number(
          service.precio_base ||
          0
        );
      }


      // ===============================================
      // PRECIO EXACTO
      // ===============================================

      const exactPrice =
        servicePrices.find(
          (price) =>
            Number(
              price.id_servicio
            ) ===
              Number(
                service.id_servicio
              ) &&
            price.especie ===
              selectedPet.especie &&
            price.tamano ===
              selectedPet.tamano
        );


      if (exactPrice) {
        return Number(
          exactPrice.precio ||
          0
        );
      }


      // ===============================================
      // PRECIO POR ESPECIE
      // ===============================================

      const speciesPrice =
        servicePrices.find(
          (price) =>
            Number(
              price.id_servicio
            ) ===
              Number(
                service.id_servicio
              ) &&
            price.especie ===
              selectedPet.especie &&
            (
              price.tamano == null ||
              price.tamano ===
                ""
            )
        );


      if (
        speciesPrice
      ) {
        return Number(
          speciesPrice.precio ||
          0
        );
      }


      // ===============================================
      // PRECIO BASE
      // ===============================================

      return Number(
        service.precio_base ||
        0
      );
    };


  // =====================================================
  // TOTAL SERVICIOS
  // =====================================================

  const servicesTotal =
    useMemo(
      () =>
        services
          .filter(
            (service) =>
              form.servicios
                .includes(
                  service.id_servicio
                )
          )
          .reduce(
            (
              total,
              service
            ) =>
              total +
              getServicePrice(
                service
              ),
            0
          ),
      [
        services,
        servicePrices,
        selectedPet,
        form.servicios,
      ]
    );


  // =====================================================
  // COSTO DE VISITA
  // =====================================================

  const visitCost =
    Number(
      routeInfo?.visitCost ||
      0
    );


  // =====================================================
  // TOTAL GENERAL
  // =====================================================

  const grandTotal =
    servicesTotal +
    visitCost;


  // =====================================================
  // CAMBIAR INPUT
  // =====================================================

  const handleChange =
    (
      event
    ) => {
      const {
        name,
        value,
      } =
        event.target;


      setForm(
        (current) => ({
          ...current,

          [name]:
            value,
        })
      );


      setError("");
      setSuccess("");
    };


  // =====================================================
  // CAMBIAR MASCOTA
  // =====================================================

  const handlePetChange =
    (
      event
    ) => {
      const value =
        event.target.value;


      setForm(
        (current) => ({
          ...current,

          id_mascota:
            value,

          servicios:
            [],
        })
      );


      setError("");
      setSuccess("");
    };


  // =====================================================
  // SELECCIONAR SERVICIO
  // =====================================================

  const toggleService =
    (
      idServicio
    ) => {
      setForm(
        (current) => {
          const selected =
            current.servicios
              .includes(
                idServicio
              );


          return {
            ...current,

            servicios:
              selected
                ? current
                    .servicios
                    .filter(
                      (id) =>
                        id !==
                        idServicio
                    )

                : [
                    ...current
                      .servicios,

                    idServicio,
                  ],
          };
        }
      );


      setError("");
      setSuccess("");
    };


  // =====================================================
  // VALIDACIÓN
  // =====================================================

  const validateForm =
    () => {
      if (!client) {
        return (
          "No fue posible identificar tu perfil de cliente."
        );
      }


      if (!form.id_mascota) {
        return (
          "Selecciona una mascota."
        );
      }


      if (!form.fecha) {
        return (
          "Selecciona una fecha."
        );
      }


      if (
        form.fecha < today
      ) {
        return (
          "No puedes agendar una cita en una fecha anterior."
        );
      }


      if (!form.hora) {
        return (
          "Selecciona una hora."
        );
      }


      if (
        form.servicios
          .length === 0
      ) {
        return (
          "Selecciona al menos un servicio."
        );
      }


      if (
        !form
          .direccion_servicio
          .trim()
      ) {
        return (
          "Ingresa la dirección donde se realizará el servicio."
        );
      }


      if (
        !form.colonia
          .trim()
      ) {
        return (
          "Ingresa la colonia."
        );
      }


      return null;
    };


  // =====================================================
  // COMPROBAR DISPONIBILIDAD
  // =====================================================

  const checkAvailability =
    async () => {
      const {
        data,

        error:
          availabilityError,
      } = await supabase
        .from("citas")
        .select(`
          id_cita,
          estado
        `)
        .eq(
          "fecha",
          form.fecha
        )
        .eq(
          "hora",
          form.hora
        )
        .in(
          "estado",
          [
            "PENDIENTE",
            "CONFIRMADA",
            "EN_PROCESO",
            "REPROGRAMADA",
          ]
        );


      if (
        availabilityError
      ) {
        throw availabilityError;
      }


      return (
        data?.length === 0
      );
    };


  // =====================================================
  // CREAR CITA
  // =====================================================

  const handleSubmit =
    async (
      event
    ) => {
      event.preventDefault();


      const validationError =
        validateForm();


      if (
        validationError
      ) {
        setError(
          validationError
        );

        return;
      }


      try {
        setSaving(
          true
        );

        setError("");
        setSuccess("");


        // ===============================================
        // DISPONIBILIDAD
        // ===============================================

        const available =
          await checkAvailability();


        if (!available) {
          setError(
            "Ya existe una cita programada para esa fecha y hora. Selecciona otro horario."
          );

          return;
        }


        // ===============================================
        // COSTO DE VISITA DEFINITIVO
        // ===============================================

        let finalVisitCost =
          visitCost;


        // ===============================================
        // RECALCULAR RUTA SI ES NECESARIO
        // ===============================================

        if (
          client?.latitud != null &&
          client?.longitud != null &&
          !routeInfo
        ) {
          try {
            const route =
              await calculateRoute(
                Number(
                  client.latitud
                ),

                Number(
                  client.longitud
                )
              );


            finalVisitCost =
              Number(
                route?.visitCost ||
                0
              );

          } catch (
            routeError
          ) {
            console.error(
              "No fue posible calcular el costo de traslado:",
              routeError
            );


            finalVisitCost =
              0;
          }
        }


        // ===============================================
        // INSERTAR CITA
        // ===============================================

        const {
          data:
            appointment,

          error:
            appointmentError,
        } = await supabase
          .from("citas")
          .insert({
            id_cliente:
              client.id_cliente,

            id_mascota:
              Number(
                form.id_mascota
              ),

            fecha:
              form.fecha,

            hora:
              form.hora,

            direccion_servicio:
              form
                .direccion_servicio
                .trim(),

            colonia:
              form.colonia
                .trim(),

            // ===========================================
            // AQUÍ SE GUARDA:
            //
            // distancia × $10/km
            // ===========================================

            costo_visita:
              finalVisitCost,

            estado:
              "PENDIENTE",

            notas:
              form.notas
                .trim() ||
              null,

            id_usuario:
              user.id_usuario,
          })
          .select(`
            id_cita
          `)
          .single();


        if (
          appointmentError
        ) {
          throw appointmentError;
        }


        // ===============================================
        // DETALLE CITA
        // ===============================================

        const details =
          form.servicios.map(
            (
              idServicio
            ) => {
              const service =
                services.find(
                  (item) =>
                    Number(
                      item.id_servicio
                    ) ===
                    Number(
                      idServicio
                    )
                );


              return {
                id_cita:
                  appointment.id_cita,

                id_servicio:
                  Number(
                    idServicio
                  ),

                cantidad:
                  1,

                precio:
                  getServicePrice(
                    service
                  ),
              };
            }
          );


        // ===============================================
        // INSERTAR DETALLES
        // ===============================================

        const {
          error:
            detailsError,
        } = await supabase
          .from(
            "detalle_cita"
          )
          .insert(
            details
          );


        // ===============================================
        // ROLLBACK MANUAL
        // ===============================================

        if (
          detailsError
        ) {
          console.error(
            "Error creando detalle_cita:",
            detailsError
          );


          const {
            error:
              rollbackError,
          } = await supabase
            .from("citas")
            .delete()
            .eq(
              "id_cita",
              appointment.id_cita
            );


          if (
            rollbackError
          ) {
            console.error(
              "Error haciendo rollback:",
              rollbackError
            );
          }


          throw detailsError;
        }


        // ===============================================
        // ÉXITO
        // ===============================================

        setSuccess(
          "Tu cita se registró correctamente."
        );


        // ===============================================
        // RECARGAR DASHBOARD
        // ===============================================

        if (
          onCreated
        ) {
          await onCreated(
            appointment.id_cita
          );
        }


        // ===============================================
        // CERRAR
        // ===============================================

        window.setTimeout(
          () => {
            onClose?.();
          },
          900
        );

      } catch (
        saveError
      ) {
        console.error(
          "Error creando cita:",
          saveError
        );


        setError(
          saveError.message ||
          "No fue posible agendar la cita."
        );

      } finally {
        setSaving(
          false
        );
      }
    };


  // =====================================================
  // INTERFAZ
  // =====================================================

  return (
    <div
      className="
        fixed
        inset-0
        z-[300]

        flex
        items-center
        justify-center

        bg-canwash-dark/70

        p-4

        backdrop-blur-sm
      "

      onMouseDown={(
        event
      ) => {
        if (
          event.target ===
            event.currentTarget &&
          !saving
        ) {
          onClose?.();
        }
      }}
    >

      <section
        role="dialog"

        aria-modal="true"

        aria-labelledby="appointment-title"

        className="
          max-h-[92vh]

          w-full
          max-w-3xl

          overflow-y-auto

          rounded-3xl

          bg-canwash-background

          p-5

          shadow-2xl

          sm:p-7
          lg:p-8
        "
      >

        {/* =================================================
            HEADER
        ================================================== */}

        <header
          className="
            flex
            items-start
            justify-between
            gap-4
          "
        >

          <div>

            <span
              className="
                text-[10px]
                font-bold
                tracking-[0.2em]

                text-canwash
              "
            >
              CAN WASH
            </span>


            <h2
              id="appointment-title"

              className="
                mt-1

                text-2xl
                font-bold

                text-canwash-dark

                sm:text-3xl
              "
            >
              Agendar cita
            </h2>


            <p
              className="
                mt-2

                max-w-xl

                text-sm
                leading-6

                text-canwash-muted
              "
            >
              Selecciona tu mascota,
              fecha, horario y los
              servicios que necesita.
            </p>

          </div>


          <button
            type="button"

            onClick={
              onClose
            }

            disabled={
              saving
            }

            aria-label="Cerrar"

            className="
              grid
              h-10
              w-10
              shrink-0
              place-items-center

              rounded-full

              bg-canwash-light

              text-canwash-dark

              transition

              hover:bg-canwash
              hover:text-white

              disabled:
              cursor-not-allowed

              disabled:
              opacity-50
            "
          >
            <X
              size={20}
            />
          </button>

        </header>


        {/* =================================================
            CARGANDO
        ================================================== */}

        {loadingData ? (
          <div
            className="
              flex
              min-h-[350px]
              items-center
              justify-center
            "
          >

            <div
              className="
                text-center
              "
            >

              <LoaderCircle
                size={32}

                className="
                  mx-auto

                  animate-spin

                  text-canwash
                "
              />


              <p
                className="
                  mt-3

                  text-sm

                  text-canwash-muted
                "
              >
                Cargando información...
              </p>

            </div>

          </div>

        ) : (
          <form
            onSubmit={
              handleSubmit
            }

            className="
              mt-8
            "
          >

            {/* ===========================================
                SIN MASCOTAS
            ============================================ */}

            {pets.length === 0 && (
              <div
                className="
                  mb-6

                  flex
                  items-start
                  gap-3

                  rounded-xl

                  border
                  border-amber-200

                  bg-amber-50

                  p-4

                  text-sm
                  text-amber-800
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
                  Primero debes registrar
                  una mascota antes de
                  poder agendar una cita.
                </span>

              </div>
            )}


            {/* ===========================================
                MASCOTA
            ============================================ */}

            <FieldLabel
              htmlFor="id_mascota"
            >
              Mascota
            </FieldLabel>


            <InputBox
              icon={
                <PawPrint
                  size={20}
                />
              }
            >

              <select
                id="id_mascota"

                name="id_mascota"

                value={
                  form.id_mascota
                }

                onChange={
                  handlePetChange
                }

                disabled={
                  saving ||
                  pets.length === 0
                }

                className="
                  min-w-0
                  flex-1

                  bg-transparent

                  py-4

                  text-sm

                  text-canwash-dark

                  outline-none

                  disabled:
                  opacity-50
                "
              >

                <option value="">
                  Selecciona una mascota
                </option>


                {pets.map(
                  (
                    pet
                  ) => (
                    <option
                      key={
                        pet.id_mascota
                      }

                      value={
                        pet.id_mascota
                      }
                    >
                      {pet.nombre}

                      {" — "}

                      {pet.especie}

                      {pet.tamano
                        ? ` — ${pet.tamano}`
                        : ""}
                    </option>
                  )
                )}

              </select>

            </InputBox>


            {/* ===========================================
                DATOS MASCOTA
            ============================================ */}

            {selectedPet && (
              <div
                className="
                  mt-3

                  flex
                  flex-wrap
                  gap-2
                "
              >

                <Tag>
                  {
                    selectedPet.especie
                  }
                </Tag>


                {selectedPet.raza && (
                  <Tag>
                    {
                      selectedPet.raza
                    }
                  </Tag>
                )}


                {selectedPet.tamano && (
                  <Tag>
                    {
                      selectedPet.tamano
                    }
                  </Tag>
                )}


                {selectedPet
                  .peso_kg != null && (
                  <Tag>
                    {
                      selectedPet
                        .peso_kg
                    }{" "}
                    kg
                  </Tag>
                )}

              </div>
            )}


            {/* ===========================================
                FECHA + HORA
            ============================================ */}

            <div
              className="
                mt-6

                grid
                grid-cols-1
                gap-4

                sm:grid-cols-2
              "
            >

              <div>

                <FieldLabel
                  htmlFor="fecha"
                >
                  Fecha
                </FieldLabel>


                <InputBox
                  icon={
                    <CalendarDays
                      size={20}
                    />
                  }
                >

                  <input
                    id="fecha"

                    type="date"

                    name="fecha"

                    min={
                      today
                    }

                    value={
                      form.fecha
                    }

                    onChange={
                      handleChange
                    }

                    disabled={
                      saving
                    }

                    className="
                      min-w-0
                      flex-1

                      bg-transparent

                      py-4

                      text-sm

                      text-canwash-dark

                      outline-none
                    "
                  />

                </InputBox>

              </div>


              <div>

                <FieldLabel
                  htmlFor="hora"
                >
                  Hora
                </FieldLabel>


                <InputBox
                  icon={
                    <Clock
                      size={20}
                    />
                  }
                >

                  <input
                    id="hora"

                    type="time"

                    name="hora"

                    value={
                      form.hora
                    }

                    onChange={
                      handleChange
                    }

                    disabled={
                      saving
                    }

                    className="
                      min-w-0
                      flex-1

                      bg-transparent

                      py-4

                      text-sm

                      text-canwash-dark

                      outline-none
                    "
                  />

                </InputBox>

              </div>

            </div>


            {/* ===========================================
                SERVICIO A DOMICILIO
            ============================================ */}

            <div
              className="
                mt-7

                rounded-2xl

                border
                border-canwash-light

                bg-white/60

                p-5
              "
            >

              <div
                className="
                  flex
                  items-start
                  gap-3
                "
              >

                <div
                  className="
                    grid
                    h-10
                    w-10
                    shrink-0
                    place-items-center

                    rounded-xl

                    bg-canwash-light

                    text-canwash
                  "
                >
                  <MapPin
                    size={20}
                  />
                </div>


                <div>

                  <h3
                    className="
                      text-sm
                      font-bold

                      text-canwash-dark
                    "
                  >
                    Servicio a domicilio
                  </h3>


                  <p
                    className="
                      mt-1

                      text-xs
                      leading-5

                      text-canwash-muted
                    "
                  >
                    Se utiliza la ubicación
                    guardada en tu perfil.
                    El traslado cuesta
                    $10 MXN por kilómetro.
                  </p>

                </div>

              </div>


              {/* SIN UBICACIÓN */}

              {(
                client?.latitud == null ||
                client?.longitud == null
              ) && (
                <div
                  className="
                    mt-4

                    rounded-xl

                    border
                    border-amber-200

                    bg-amber-50

                    px-4
                    py-3

                    text-sm
                    text-amber-800
                  "
                >
                  No tienes una ubicación
                  guardada. No será posible
                  calcular automáticamente
                  el costo del traslado.
                </div>
              )}


              {/* CALCULANDO */}

              {calculatingRoute && (
                <div
                  className="
                    mt-4

                    flex
                    items-center
                    gap-3

                    rounded-xl

                    bg-canwash-background

                    p-4

                    text-sm
                    text-canwash-muted
                  "
                >

                  <LoaderCircle
                    size={18}

                    className="
                      animate-spin

                      text-canwash
                    "
                  />

                  Calculando distancia...

                </div>
              )}


              {/* INFORMACIÓN RUTA */}

              {routeInfo &&
                !calculatingRoute && (
                <>
                  <div
                    className="
                      mt-4

                      grid
                      grid-cols-1
                      gap-3

                      sm:grid-cols-3
                    "
                  >

                    <RouteInformation
                      icon={
                        <Navigation
                          size={18}
                        />
                      }

                      label="Distancia"

                      value={`${routeInfo.distanceKm.toFixed(
                        2
                      )} km`}
                    />


                    <RouteInformation
                      icon={
                        <Clock
                          size={18}
                        />
                      }

                      label="Tiempo"

                      value={`${routeInfo.durationMinutes} min`}
                    />


                    <RouteInformation
                      icon={
                        <Route
                          size={18}
                        />
                      }

                      label="Visita"

                      value={`$${routeInfo.visitCost.toFixed(
                        2
                      )}`}
                    />

                  </div>


                  {/* =====================================
                      EXPLICACIÓN DEL COSTO
                  ====================================== */}

                  <div
                    className="
                      mt-3

                      flex
                      items-center
                      justify-between
                      gap-4

                      rounded-xl

                      bg-canwash-light/50

                      px-4
                      py-3
                    "
                  >

                    <span
                      className="
                        text-xs

                        text-canwash-muted
                      "
                    >
                      {routeInfo.distanceKm.toFixed(
                        2
                      )}{" "}
                      km × $
                      {PRICE_PER_KM.toFixed(
                        2
                      )}
                      /km
                    </span>


                    <strong
                      className="
                        text-sm

                        text-canwash-dark
                      "
                    >
                      $
                      {routeInfo.visitCost.toFixed(
                        2
                      )}
                    </strong>

                  </div>

                </>
              )}

            </div>


            {/* ===========================================
                DIRECCIÓN / COLONIA
            ============================================ */}

            <div
              className="
                mt-6

                grid
                grid-cols-1
                gap-4

                sm:grid-cols-2
              "
            >

              <div>

                <FieldLabel
                  htmlFor="direccion_servicio"
                >
                  Dirección
                </FieldLabel>


                <InputBox
                  icon={
                    <Home
                      size={20}
                    />
                  }
                >

                  <input
                    id="direccion_servicio"

                    type="text"

                    name="direccion_servicio"

                    value={
                      form
                        .direccion_servicio
                    }

                    onChange={
                      handleChange
                    }

                    disabled={
                      saving
                    }

                    placeholder="Calle, número y referencias"

                    className="
                      min-w-0
                      flex-1

                      bg-transparent

                      py-4

                      text-sm

                      text-canwash-dark

                      outline-none
                    "
                  />

                </InputBox>

              </div>


              <div>

                <FieldLabel
                  htmlFor="colonia"
                >
                  Colonia
                </FieldLabel>


                <InputBox
                  icon={
                    <MapPin
                      size={20}
                    />
                  }
                >

                  <input
                    id="colonia"

                    type="text"

                    name="colonia"

                    value={
                      form.colonia
                    }

                    onChange={
                      handleChange
                    }

                    disabled={
                      saving
                    }

                    placeholder="Colonia"

                    className="
                      min-w-0
                      flex-1

                      bg-transparent

                      py-4

                      text-sm

                      text-canwash-dark

                      outline-none
                    "
                  />

                </InputBox>

              </div>

            </div>


            {/* ===========================================
                SERVICIOS
            ============================================ */}

            <div
              className="
                mt-7
              "
            >

              <div
                className="
                  flex
                  items-center
                  gap-2
                "
              >

                <Scissors
                  size={19}

                  className="
                    text-canwash
                  "
                />


                <h3
                  className="
                    text-sm
                    font-bold

                    text-canwash-dark
                  "
                >
                  Servicios
                </h3>

              </div>


              {!selectedPet && (
                <p
                  className="
                    mt-2

                    text-xs

                    text-canwash-muted
                  "
                >
                  Selecciona una mascota
                  para consultar los
                  precios.
                </p>
              )}


              {services.length === 0 ? (
                <div
                  className="
                    mt-4

                    rounded-xl

                    border
                    border-canwash-light

                    bg-white/60

                    p-5

                    text-center

                    text-sm
                    text-canwash-muted
                  "
                >
                  No hay servicios
                  disponibles.
                </div>

              ) : (
                <div
                  className="
                    mt-4

                    grid
                    grid-cols-1
                    gap-3
                  "
                >

                  {services.map(
                    (
                      service
                    ) => {
                      const selected =
                        form.servicios
                          .includes(
                            service
                              .id_servicio
                          );


                      const price =
                        getServicePrice(
                          service
                        );


                      return (
                        <button
                          key={
                            service
                              .id_servicio
                          }

                          type="button"

                          onClick={() =>
                            toggleService(
                              service
                                .id_servicio
                            )
                          }

                          disabled={
                            saving ||
                            !selectedPet
                          }

                          className={`
                            flex
                            items-center
                            justify-between
                            gap-4

                            rounded-xl

                            border

                            p-4

                            text-left

                            transition

                            disabled:
                            cursor-not-allowed

                            disabled:
                            opacity-50

                            ${
                              selected
                                ? `
                                  border-canwash
                                  bg-canwash-light/70
                                  shadow-sm
                                `
                                : `
                                  border-canwash-light
                                  bg-white/70

                                  hover:border-canwash/50
                                  hover:bg-white
                                `
                            }
                          `}
                        >

                          <div
                            className="
                              min-w-0
                            "
                          >

                            <strong
                              className="
                                block

                                text-sm

                                text-canwash-dark
                              "
                            >
                              {
                                service.nombre
                              }
                            </strong>


                            {service.descripcion && (
                              <span
                                className="
                                  mt-1
                                  block

                                  text-xs
                                  leading-5

                                  text-canwash-muted
                                "
                              >
                                {
                                  service
                                    .descripcion
                                }
                              </span>
                            )}

                          </div>


                          <span
                            className="
                              shrink-0

                              text-sm
                              font-bold

                              text-canwash
                            "
                          >
                            $
                            {price.toFixed(
                              2
                            )}
                          </span>

                        </button>
                      );
                    }
                  )}

                </div>
              )}

            </div>


            {/* ===========================================
                NOTAS
            ============================================ */}

            <div
              className="
                mt-6
              "
            >

              <FieldLabel
                htmlFor="notas"
              >
                Notas
              </FieldLabel>


              <textarea
                id="notas"

                name="notas"

                value={
                  form.notas
                }

                onChange={
                  handleChange
                }

                disabled={
                  saving
                }

                rows={3}

                placeholder="Indicaciones sobre tu mascota o el servicio..."

                className="
                  w-full

                  resize-none

                  rounded-xl

                  border
                  border-canwash-light

                  bg-white/70

                  px-4
                  py-3.5

                  text-sm
                  leading-6

                  text-canwash-dark

                  outline-none

                  transition

                  placeholder:
                  text-slate-400

                  focus:
                  border-canwash

                  focus:
                  ring-4

                  focus:
                  ring-canwash/20
                "
              />

            </div>


            {/* ===========================================
                RESUMEN
            ============================================ */}

            <div
              className="
                mt-7

                overflow-hidden

                rounded-2xl

                border
                border-canwash-light

                bg-white/70
              "
            >

              <div
                className="
                  border-b
                  border-canwash-light

                  px-5
                  py-4
                "
              >

                <h3
                  className="
                    text-sm
                    font-bold

                    text-canwash-dark
                  "
                >
                  Resumen
                </h3>

              </div>


              <div
                className="
                  space-y-3

                  p-5
                "
              >

                <PriceRow
                  label="Servicios"

                  value={
                    servicesTotal
                  }
                />


                <PriceRow
                  label={
                    routeInfo
                      ? `Visita (${routeInfo.distanceKm.toFixed(
                          2
                        )} km × $${PRICE_PER_KM}/km)`
                      : "Costo de visita"
                  }

                  value={
                    visitCost
                  }
                />


                <div
                  className="
                    border-t
                    border-canwash-light

                    pt-4
                  "
                >

                  <div
                    className="
                      flex
                      items-end
                      justify-between
                      gap-4
                    "
                  >

                    <div>

                      <span
                        className="
                          block

                          text-xs
                          font-semibold

                          text-canwash-muted
                        "
                      >
                        Total estimado
                      </span>


                      <span
                        className="
                          mt-1
                          block

                          text-[11px]

                          text-canwash-muted
                        "
                      >
                        Incluye los servicios
                        seleccionados y el
                        traslado.
                      </span>

                    </div>


                    <strong
                      className="
                        shrink-0

                        text-2xl

                        text-canwash-dark
                      "
                    >
                      $
                      {grandTotal.toFixed(
                        2
                      )}
                    </strong>

                  </div>

                </div>

              </div>

            </div>


            {/* ===========================================
                ERROR
            ============================================ */}

            {error && (
              <div
                role="alert"

                className="
                  mt-5

                  flex
                  items-start
                  gap-3

                  rounded-xl

                  border
                  border-red-200

                  bg-red-50

                  p-4

                  text-sm
                  leading-5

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


            {/* ===========================================
                ÉXITO
            ============================================ */}

            {success && (
              <div
                role="status"

                className="
                  mt-5

                  flex
                  items-start
                  gap-3

                  rounded-xl

                  border
                  border-emerald-200

                  bg-emerald-50

                  p-4

                  text-sm
                  font-medium

                  text-emerald-700
                "
              >

                <CheckCircle2
                  size={19}

                  className="
                    mt-0.5
                    shrink-0
                  "
                />


                <span>
                  {success}
                </span>

              </div>
            )}


            {/* ===========================================
                ACCIONES
            ============================================ */}

            <div
              className="
                mt-7

                flex
                flex-col-reverse
                gap-3

                sm:flex-row
                sm:justify-end
              "
            >

              <button
                type="button"

                onClick={
                  onClose
                }

                disabled={
                  saving
                }

                className="
                  rounded-xl

                  px-5
                  py-3.5

                  text-sm
                  font-semibold

                  text-canwash-muted

                  transition

                  hover:bg-canwash-light

                  disabled:
                  opacity-50
                "
              >
                Cancelar
              </button>


              <button
                type="submit"

                disabled={
                  saving ||
                  loadingData ||
                  pets.length === 0
                }

                className="
                  flex
                  items-center
                  justify-center
                  gap-2

                  rounded-xl

                  bg-canwash

                  px-6
                  py-3.5

                  text-sm
                  font-semibold
                  text-white

                  shadow-lg
                  shadow-canwash/20

                  transition

                  hover:-translate-y-0.5
                  hover:bg-[#7899A4]
                  hover:shadow-xl

                  disabled:
                  cursor-not-allowed

                  disabled:
                  translate-y-0

                  disabled:
                  opacity-60
                "
              >

                {saving ? (
                  <LoaderCircle
                    size={18}

                    className="
                      animate-spin
                    "
                  />
                ) : (
                  <CalendarDays
                    size={18}
                  />
                )}


                {saving
                  ? "Agendando..."
                  : "Confirmar cita"}

              </button>

            </div>

          </form>
        )}

      </section>

    </div>
  );
}


// =========================================================
// LABEL
// =========================================================

function FieldLabel({
  htmlFor,
  children,
}) {
  return (
    <label
      htmlFor={
        htmlFor
      }

      className="
        mb-2
        block

        text-sm
        font-semibold

        text-canwash-dark
      "
    >
      {children}
    </label>
  );
}


// =========================================================
// INPUT
// =========================================================

function InputBox({
  icon,
  children,
}) {
  return (
    <div
      className="
        flex
        min-h-12
        items-center
        gap-3

        rounded-xl

        border
        border-canwash-light

        bg-white/70

        px-4

        transition

        focus-within:
        border-canwash

        focus-within:
        ring-4

        focus-within:
        ring-canwash/20
      "
    >

      <span
        className="
          shrink-0

          text-canwash
        "
      >
        {icon}
      </span>


      {children}

    </div>
  );
}


// =========================================================
// TAG
// =========================================================

function Tag({
  children,
}) {
  return (
    <span
      className="
        rounded-full

        bg-canwash-light

        px-3
        py-1.5

        text-[11px]
        font-semibold

        text-canwash-dark
      "
    >
      {children}
    </span>
  );
}


// =========================================================
// INFORMACIÓN DE RUTA
// =========================================================

function RouteInformation({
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

        bg-canwash-background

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
            tracking-wide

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
// PRECIO
// =========================================================

function PriceRow({
  label,
  value,
}) {
  return (
    <div
      className="
        flex
        items-center
        justify-between
        gap-4
      "
    >

      <span
        className="
          text-sm

          text-canwash-muted
        "
      >
        {label}
      </span>


      <strong
        className="
          text-sm

          text-canwash-dark
        "
      >
        $
        {Number(
          value || 0
        ).toFixed(2)}
      </strong>

    </div>
  );
}


export default AppointmentForm;