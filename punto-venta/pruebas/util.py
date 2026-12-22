"""Ayudas para moverse por la app como una persona, en computadora o celular."""
def va(g, t, sub=None):
    b = g.locator(f'#nav [data-t={t}]')
    if not b.is_visible(): g.click('#nmas')
    b.click()
    if sub: g.click(f'#{t} [data-sub={sub}]')
