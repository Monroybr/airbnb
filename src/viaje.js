const lista = document.querySelector('.destinos__grid');
const [anterior, siguiente] = document.querySelectorAll('.fila button');
const destino = document.querySelector('#ubicacion');
const llegada = document.querySelector('#llegada');
const salida = document.querySelector('#salida');

function actualizarBotones() {
    anterior.disabled = lista.scrollLeft < 1;
    siguiente.disabled = lista.scrollLeft + lista.clientWidth >= lista.scrollWidth - 1;
}

function mover(sentido) {
    const paso = lista.querySelector(".destino:not([hidden])").offsetWidth + parseFloat(getComputedStyle(lista).columnGap);
    lista.scrollBy({ left: sentido * paso, behavior: 'smooth' });
}

anterior.onclick = () => mover(-1);
siguiente.onclick = () => mover(1);
lista.addEventListener('scroll', actualizarBotones);
new ResizeObserver(actualizarBotones).observe(lista);

const formulario = document.querySelector('.formulario');
const huespedes = document.querySelector('#huespedes');
const opciones = document.querySelector('#opciones');
const panel = document.querySelector('#estancias');
const titulo = panel.querySelector('h2');
const moneda = new Intl.NumberFormat('es-CO', {style:'currency', currency:'COP', maximumFractionDigits:0});
const dia = 86400000;
const hoy = new Date();
llegada.min = new Date(hoy - hoy.getTimezoneOffset() * 60000).toISOString().slice(0,10);

function actualizarSalida() {
    const inicio = Date.parse(llegada.value || llegada.min);
    salida.min = new Date(inicio + dia).toISOString().slice(0,10);
    if (salida.value < salida.min) salida.value = '';
}
actualizarSalida();
llegada.addEventListener('input', actualizarSalida);

function normalizar(texto) {
    return texto.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Inventario de demostración. Cada reserva excluye el día de salida.
const tipos = [
    {nombre:'Refugio para dos', capacidad:2, tarifa:180000, foto:2},
    {nombre:'Casa con terraza', capacidad:4, tarifa:280000, foto:3},
    {nombre:'Cabaña familiar', capacidad:6, tarifa:390000, foto:1},
    {nombre:'Casa para grupos', capacidad:10, tarifa:560000, foto:4}
];
const ciudades = [...lista.children].map((tarjeta, indice) => {
    const nombre = tarjeta.querySelector('h3').textContent;
    opciones.append(new Option(nombre, nombre));
    const boton = document.createElement('button');
    boton.textContent = nombre;
    boton.onclick = () => {
        destino.value = nombre;
        filtrar();
        formulario.scrollIntoView({block:'center'});
        llegada.focus({preventScroll:true});
    };
    tarjeta.querySelector('h3').replaceChildren(boton);
    const alojamientos = tipos.map((tipo, i) => {
        const inicio = Date.parse(llegada.min) + (3 + indice + i * 7) * dia;
        return {...tipo, tarifa:tipo.tarifa + indice * 12000,
            reservas: i === 3 ? [] : [[inicio, inicio + 2 * dia]]};
    });
    return {nombre, tarjeta, alojamientos};
});

function filtrar() {
    const filtro = normalizar(destino.value);
    const coincidencias = ciudades.filter(ciudad => normalizar(ciudad.nombre).includes(filtro));
    for (const ciudad of ciudades) ciudad.tarjeta.hidden = !coincidencias.includes(ciudad);
    destino.setCustomValidity(coincidencias.length ? '' : 'Selecciona un destino de la lista.');
    document.querySelector('#resultado').textContent = coincidencias.length ? '' : 'No hay destinos con ese nombre.';
    lista.scrollLeft = 0;
    actualizarBotones();
    panel.hidden = true;
    return coincidencias;
}
destino.addEventListener('input', filtrar);
formulario.addEventListener('input', () => { panel.hidden = true; });

function disponible(casa, entrada, fin, personas) {
    return casa.capacidad >= personas &&
        !casa.reservas.some(([desde, hasta]) => entrada < hasta && fin > desde);
}

formulario.onsubmit = evento => {
    evento.preventDefault();
    const resultados = filtrar();
    if (resultados.length !== 1) {
        destino.setCustomValidity('Elige un destino de la lista.');
        destino.reportValidity();
        return;
    }
    const [ciudad] = resultados;
    destino.value = ciudad.nombre;
    const entrada = llegada.valueAsNumber;
    const fin = salida.valueAsNumber;
    const noches = (fin - entrada) / dia;
    const personas = huespedes.valueAsNumber;
    const casas = ciudad.alojamientos.filter(casa => disponible(casa, entrada, fin, personas));
    titulo.textContent = casas.length ? 'Alojamientos en ' + ciudad.nombre : 'No hay alojamientos disponibles en ' + ciudad.nombre;
    const fecha = valor => new Date(valor).toLocaleDateString('es-CO',{timeZone:'UTC'});
    panel.querySelector('.resumen').textContent = [
        fecha(entrada) + ' – ' + fecha(fin),
        noches + (noches === 1 ? ' noche' : ' noches'),
        personas + (personas === 1 ? ' huésped' : ' huéspedes')
    ].join(' · ') + (casas.length ? '' : '. Prueba otras fechas o menos huéspedes.');
    const grid = panel.querySelector('.lugares__grid');
    grid.replaceChildren();
    for (const casa of casas) {
        const ficha = document.createElement('article');
        ficha.innerHTML = `
            <img class="lugar__imagen" alt="" src="build/img/vive_${casa.foto}.webp">
            <h3 class="lugar__nombre">${casa.nombre}</h3>
            <p>Hasta ${casa.capacidad} huéspedes</p>
            <p>${moneda.format(casa.tarifa)} por noche</p>
            <strong>${moneda.format(casa.tarifa * noches)} en total</strong>`;
        grid.append(ficha);
    }
    panel.hidden = false;
    titulo.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
};
