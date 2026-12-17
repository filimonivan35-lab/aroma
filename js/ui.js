'use strict';
gsap.registerPlugin(ScrollTrigger);

const heroV = document.getElementById('hero-video');
const brewV = document.getElementById('brew-video');
const cue = document.querySelector('.scroll-cue');

/**
 * Надежная функция для скраббинга видео
 * Решает проблемы с iOS, задержкой метаданных и дерганьем
 */
function scrubVideo(video, triggerSel, pinSel, end) {
    if (!video) return;

    // Принудительно начинаем загрузку метаданных
    video.load();

    let isInitialized = false;
    let scrollTriggerInstance = null;

    const initScrub = () => {
        if (isInitialized) return;
        
        // Проверяем, что длительность доступна и это не Infinity (бывает при стриминге)
        if (!video.duration || isNaN(video.duration) || video.duration === Infinity) {
            console.warn(`Video duration not ready for ${triggerSel}. Retrying...`);
            return;
        }

        isInitialized = true;

        // iOS Unlock Trick: заставляем браузер "разрешить" управление видео
        video.muted = true;
        video.playsInline = true;
        video.play().then(() => {
            video.pause();
        }).catch(() => {
            // Игнорируем ошибки автовоспроизведения, так как видео уже muted
        });

        // Создаем ScrollTrigger
        scrollTriggerInstance = ScrollTrigger.create({
            trigger: triggerSel,
            start: 'top top',
            end: end,
            pin: pinSel,
            pinSpacing: true,
            anticipatePin: 1,
            scrub: 0.5, // Более плавное значение для всех устройств
            invalidateOnRefresh: true,
            onUpdate: (self) => {
                if (!video.duration) return;
                
                // Рассчитываем целевое время
                const targetTime = self.progress * video.duration;
                
                // Обновляем currentTime только если разница существенна (> 0.05 сек)
                // Это предотвращает избыточные вызовы и дерганье
                if (Math.abs(targetTime - video.currentTime) > 0.05) {
                    try {
                        video.currentTime = targetTime;
                    } catch (e) {
                        // Игнорируем ошибки установки времени (например, если буфер не дошел)
                    }
                }

                // Скрываем подсказку скролла на hero-секции
                if (triggerSel === '#hero' && cue) {
                    cue.classList.toggle('hidden', self.progress > 0.05);
                }
            }
        });
    };

    // Попытка инициализации сразу, если данные уже есть
    if (video.readyState >= 2) {
        initScrub();
    } else {
        // Ждем загрузки метаданных
        video.addEventListener('loadedmetadata', initScrub, { once: true });
        
        // Fallback: если метаданные не загрузились через 3 секунды, 
        // мы не вешаем скрабб, чтобы не сломать скролл пользователя навсегда
        setTimeout(() => {
            if (!isInitialized) {
                console.warn(`Video init timeout for ${triggerSel}. Falling back to normal scroll.`);
                // Можно добавить класс, чтобы показать статичную картинку вместо видео
            }
        }, 3000);
    }

    // Очистка при уничтожении (хорошая практика)
    return () => {
        if (scrollTriggerInstance) scrollTriggerInstance.kill();
    };
}

// Инициализация видео с запасом длины пина для комфортного просмотра
scrubVideo(heroV, '#hero', '.hero-stage', '+=280%');
scrubVideo(brewV, '#brew', '.brew-stage', '+=180%');


/* =========================================
   ОСТАЛЬНАЯ ЛОГИКА ИНТЕРФЕЙСА
   ========================================= */

/* Плавающий индикатор */
function makeSlidingIndicator(container, selector, opts = {}) {
    if (!container) return null;
    const ind = document.createElement('div');
    ind.className = 'indicator';
    container.appendChild(ind);

    const duration = opts.duration ?? 0.45;
    const ease = opts.ease ?? 'expo.out';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const items = () => [...container.querySelectorAll(selector)];

    const moveTo = (el, immediate = false) => {
        if (!el) return;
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
        if (active) moveTo(active);
    };

    items().forEach(item => {
        item.addEventListener('click', () => {
            items().forEach(x => x.classList.remove('active'));
            item.classList.add('active');
            moveTo(item);
            if (window.innerWidth <= 768) {
                item.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
        });
    });

    const onResize = () => {
        const active = container.querySelector(`${selector}.active`);
        if (active) moveTo(active, true);
    };
    
    window.addEventListener('resize', onResize);
    container.addEventListener('scroll', onResize, { passive: true });

    // Небольшая задержка для гарантии отрисовки
    requestAnimationFrame(() => setTimeout(update, 100));

    return { update, moveTo };
}

const navIndicator  = makeSlidingIndicator(document.querySelector('.nav-pills'), '.nav-pill');
const menuIndicator = makeSlidingIndicator(document.querySelector('.menu-tabs'), '.tab');

/* Reveal on scroll — батчем, без лагов */
const reveals = gsap.utils.toArray('.reveal');
ScrollTrigger.batch(reveals, {
    onEnter: batch => {
        gsap.fromTo(batch, 
            { opacity: 0, y: 28 },
            {
                opacity: 1,
                y: 0,
                duration: 0.8,
                ease: 'power3.out',
                stagger: 0.06,
                force3D: true,
                overwrite: true
            }
        );
    },
    start: 'top 88%',
    once: true
});

/* Табы меню */
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    const c = t.dataset.cat;
    document.querySelectorAll('.dish').forEach(d => {
        const shouldHide = c !== 'all' && d.dataset.cat !== c;
        d.classList.toggle('hide', shouldHide);
    });
    // Обновляем ScrollTrigger после изменения DOM
    setTimeout(() => ScrollTrigger.refresh(), 150);
}));

/* Scrollspy для навигации */
const secs = [...document.querySelectorAll('.section[id]')];
const pills = [...document.querySelectorAll('.nav-pill')];

secs.forEach(sec => {
    ScrollTrigger.create({
        trigger: sec,
        start: 'top center',
        end: 'bottom center',
        onEnter: () => setActivePill(sec.id),
        onEnterBack: () => setActivePill(sec.id)
    });
});

function setActivePill(id) {
    pills.forEach(p => p.classList.remove('active'));
    const pill = document.querySelector(`.nav-pill[href="#${id}"]`);
    if (pill) {
        pill.classList.add('active');
        if (navIndicator) navIndicator.update();
    }
}

/* Плавный скролл по якорям */
document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
        const href = a.getAttribute('href');
        if (href === '#') return;
        const target = document.querySelector(href);
        if (target) {
            e.preventDefault();
            const offset = target.getBoundingClientRect().top + window.pageYOffset;
            window.scrollTo({ top: offset, behavior: 'smooth' });
        }
    });
});

document.querySelector('.to-top')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* Глобальный рефреш при загрузке и ресайзе */
window.addEventListener('load', () => {
    ScrollTrigger.refresh();
});

let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => ScrollTrigger.refresh(), 200);
});