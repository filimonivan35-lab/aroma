'use strict';
gsap.registerPlugin(ScrollTrigger);

const heroV = document.getElementById('hero-video');
const brewV = document.getElementById('brew-video');
const cue = document.querySelector('.scroll-cue');

const TRIM = 0.08;
const isMobile = window.innerWidth <= 768;

function scrubVideo(video, triggerSel, pinSel, end){
    if(!video) return;
    let created = false;
    let lastTime = 0;

    const setProgress = p => {
        if(!video.duration || isNaN(video.duration)) return;
        const t = (TRIM + p * (1 - TRIM * 2)) * video.duration;
        if(isFinite(t) && Math.abs(t - lastTime) > 0.04){
            lastTime = t;
            try { video.currentTime = t; } catch(e){}
        }
    };

    const run = () => {
        if(created) return;
        if(!video.duration || isNaN(video.duration)) return;
        created = true;
        video.pause();
        setProgress(0);

        ScrollTrigger.create({
            trigger: triggerSel,
            start: 'top top',
            end: end,
            pin: pinSel,
            pinSpacing: true,
            anticipatePin: 1,
            scrub: isMobile ? 0.4 : 1.2,
            invalidateOnRefresh: true,
            onUpdate(self){
                setProgress(self.progress);
                if(triggerSel === '#hero' && cue){
                    cue.classList.toggle('hidden', self.progress > 0.05);
                }
            }
        });
    };

    if(video.readyState >= 2) run();
    video.addEventListener('loadeddata', run, {once:true});
    video.addEventListener('loadedmetadata', run, {once:true});
    setTimeout(run, 2000);
}

/* Длинные пинны — пользователь успевает досмотреть видео */
scrubVideo(heroV, '#hero', '.hero-stage', '+=280%');
scrubVideo(brewV, '#brew', '.brew-stage', '+=180%');

/* Плавающий индикатор */
function makeSlidingIndicator(container, selector, opts = {}){
    if(!container) return null;
    const ind = document.createElement('div');
    ind.className = 'indicator';
    container.appendChild(ind);

    const duration = opts.duration ?? 0.45;
    const ease = opts.ease ?? 'expo.out';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const items = () => [...container.querySelectorAll(selector)];

    const moveTo = (el, immediate = false) => {
        if(!el) return;
        const cRect = container.getBoundingClientRect();
        const eRect = el.getBoundingClientRect();
        const scrollLeft = container.scrollLeft || 0;
        const top  = eRect.top  - cRect.top;
        const left = eRect.left - cRect.left + scrollLeft;
        gsap.to(ind, {
            top, left,
            width:  eRect.width,
            height: eRect.height,
            duration: immediate || reducedMotion ? 0 : duration,
            ease: immediate || reducedMotion ? 'none' : ease,
            overwrite: true,
            force3D: true
        });
    };

    const update = () => {
        const active = container.querySelector(`${selector}.active`);
        if(active) moveTo(active);
    };

    items().forEach(item => {
        item.addEventListener('click', () => {
            items().forEach(x => x.classList.remove('active'));
            item.classList.add('active');
            moveTo(item);
            if(window.innerWidth <= 768){
                item.scrollIntoView({behavior:'smooth', block:'nearest', inline:'center'});
            }
        });
    });

    const onResize = () => {
        const active = container.querySelector(`${selector}.active`);
        if(active) moveTo(active, true);
    };
    window.addEventListener('resize', onResize);
    container.addEventListener('scroll', onResize, {passive:true});

    requestAnimationFrame(() => update());

    return { update, moveTo };
}

const navIndicator  = makeSlidingIndicator(document.querySelector('.nav-pills'), '.nav-pill');
const menuIndicator = makeSlidingIndicator(document.querySelector('.menu-tabs'), '.tab');

/* Reveal on scroll — батчем, без лагов */
const reveals = gsap.utils.toArray('.reveal');
ScrollTrigger.batch(reveals, {
    onEnter: batch => {
        gsap.from(batch, {
            opacity: 0,
            y: 28,
            duration: 0.7,
            ease: 'power3.out',
            stagger: 0.05,
            force3D: true,
            overwrite: true
        });
    },
    start: 'top 88%',
    once: true
});

/* Табы меню */
document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>{
    const c = t.dataset.cat;
    document.querySelectorAll('.dish').forEach(d=>d.classList.toggle('hide', c!=='all' && d.dataset.cat!==c));
    setTimeout(() => ScrollTrigger.refresh(), 120);
}));

/* Scrollspy */
const secs = [...document.querySelectorAll('.section[id]')];
const pills = [...document.querySelectorAll('.nav-pill')];

secs.forEach(sec=>{
    ScrollTrigger.create({
        trigger: sec,
        start: 'top center',
        end: 'bottom center',
        onToggle(self){
            if(self.isActive){
                pills.forEach(p=>p.classList.remove('active'));
                const pill = document.querySelector(`.nav-pill[href="#${sec.id}"]`);
                if(pill){
                    pill.classList.add('active');
                    if(navIndicator) navIndicator.update();
                }
            }
        }
    });
});

/* Плавный скролл */
document.querySelectorAll('a[href^="#"]').forEach(a=>{
    a.addEventListener('click', e=>{
        const href = a.getAttribute('href');
        if(href === '#') return;
        const target = document.querySelector(href);
        if(target){
            e.preventDefault();
            window.scrollTo({top: target.getBoundingClientRect().top + window.pageYOffset, behavior:'smooth'});
        }
    });
});

document.querySelector('.to-top').addEventListener('click',()=>{
    window.scrollTo({top:0,behavior:'smooth'});
});

window.addEventListener('load', ()=> ScrollTrigger.refresh());
let rT;
window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(()=>ScrollTrigger.refresh(), 150); });