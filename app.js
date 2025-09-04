const { createBot, createProvider, createFlow, addKeyword, EVENTS } = require('@bot-whatsapp/bot')

const QRPortalWeb = require('@bot-whatsapp/portal')
const BaileysProvider = require('@bot-whatsapp/provider/baileys')
const MockAdapter = require('@bot-whatsapp/database/mock')

const { appendToSheetInicial , appendToSheetFinal, readSheet } = require ("./utils")
const { chat } = require("./chatgpt")

const flowGPT = addKeyword(EVENTS.WELCOME)
.addAction(async(ctx, ctxFn) => {
    const servicios = await readSheet ("Sheet1!A1:C10")
    const prompt = "Eres un asistente que tiene acceso a la base de Datos. Te voy a consultar sobre eso"
    const text = ctx.body + "\nMis Servicios son: " + gastos
    const response = await chat(prompt, text)
    await ctxFn.flowDynamic(response)
})

const flowHistory = addKeyword("Historial")
    .addAnswer("Escribe la fecha del servicio para ver los detalles (ej: 1/9/2025) o 'Salir' para abandorar el Historial:", { capture: true },
        async (ctx, ctxFn) => {
            const fechaServicio = ctx.body.trim();

            if (fechaServicio.toLowerCase() === 'salir') {
                return ctxFn.endFlow("¡Gracias por tu consulta! Puedes escribir 'Historial' para volver a empezar.");
            }

            const serviciosIniciales = await readSheet("Sheet1!A1:E10");
            const encabezadosIniciales = serviciosIniciales[0];
            const serviciosInicialesEncontrados = serviciosIniciales.filter(
                (servicio) => servicio[2] && servicio[2].trim() === fechaServicio
            );

            const serviciosFinales = await readSheet("Sheet2!A1:E10");
            const encabezadosFinales = serviciosFinales[0];
            const serviciosFinalesEncontrados = serviciosFinales.filter(
                (servicio) => servicio[2] && servicio[2].trim() === fechaServicio
            );

            if (serviciosInicialesEncontrados.length > 0) {
                let respuesta = "Servicios encontrados en la fecha proporcionada:\n\n";

                for (const servicioInicial of serviciosInicialesEncontrados) {
                    const servicioFinal = serviciosFinalesEncontrados.find(
                        (servicio) => servicio[1] && servicio[1].trim() === servicioInicial[1].trim()
                    );
                    respuesta += "------------------------\n";
                    for (let i = 0; i < encabezadosIniciales.length; i++) {
                        respuesta += `${encabezadosIniciales[i]}: ${servicioInicial[i]}\n`;
                    }
                    if (servicioFinal) {
                        const horaFinal = servicioFinal[3];
                        const kmFinal = servicioFinal[4];
                        respuesta += `${encabezadosFinales[3]}: ${horaFinal}\n`;
                        respuesta += `${encabezadosFinales[4]}: ${kmFinal}\n`;
                    } else {
                        respuesta += `${encabezadosFinales[3]}: Dato no encontrado\n`;
                        respuesta += `${encabezadosFinales[4]}: Dato no encontrado\n`;
                    }
                }
                
                await ctxFn.flowDynamic(respuesta);
            } else {
                await ctxFn.flowDynamic("No se encontraron servicios en esa fecha.");
            }
        }
    )
    .addAction(async (_, { gotoFlow }) => {
        return gotoFlow(flowHistory);
    });

const flowPrincipal = addKeyword(["Servicio Inicial"])
    .addAnswer('Hola bienvenido a el Flujo de Servicios')
     .addAnswer('Nombre del Operador', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({Operatorname: ctx.body})
        }
     )
      .addAnswer('Placas', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({licensePlate: ctx.body})
        }
      )
.addAnswer('Fecha del servicio(ej: 1/9/2025)', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({serviceDate: ctx.body})
        }
      )
      .addAnswer('Hora(ej: 4:20pm)', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({time: ctx.body})
        }
      )
      .addAnswer('Kilometraje Inicial', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({initialKm: ctx.body})
        }
      )
     .addAnswer('Gracias tus datos fueron registrados', null , 
        async(ctx, ctxFn) =>{
           const Operatorname = ctxFn.state.get("Operatorname")
           const licensePlate= ctxFn.state.get("licensePlate")
           const serviceDate = ctxFn.state.get("serviceDate")
           const time = ctxFn.state.get("time")
           const initialKm = ctxFn.state.get("initialKm")
       
           await appendToSheetInicial([Operatorname, licensePlate, serviceDate, time, initialKm])
        }
      )

const flowFinal = addKeyword(["Servicio Final"])
    .addAnswer('Hola bienvenido a el Flujo de Servicios')
     .addAnswer('Nombre del Operador', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({Operatorname: ctx.body})
        }
     )
      .addAnswer('Placas', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({licensePlate: ctx.body})
        }
      )
.addAnswer('Fecha del servivio(ej: 1/9/2025)', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({serviceDate: ctx.body})
        }
      )
      .addAnswer('Hora(ej: 6:40am)', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({time: ctx.body})
        }
      )
      .addAnswer('Kilometraje Final', {capture: true}, 
        async(ctx, ctxFn) =>{
            await ctxFn.state.update({finalKm: ctx.body})
        }
      )
     .addAnswer('Gracias tus datos fueron registrados', null , 
        async(ctx, ctxFn) =>{
           const Operatorname = ctxFn.state.get("Operatorname")
           const licensePlate= ctxFn.state.get("licensePlate")
           const serviceDate = ctxFn.state.get("serviceDate")
           const time = ctxFn.state.get("time")
           const finalKm = ctxFn.state.get("finalKm")
       
           await appendToSheetFinal([Operatorname, licensePlate, serviceDate, time, finalKm])
        }
      )

const main = async () => {
    const adapterDB = new MockAdapter()
    const adapterFlow = createFlow([flowPrincipal, flowFinal, flowHistory])
    const adapterProvider = createProvider(BaileysProvider)

    createBot({
        flow: adapterFlow,
        provider: adapterProvider,
        database: adapterDB,
    })

    QRPortalWeb()
}

main()
