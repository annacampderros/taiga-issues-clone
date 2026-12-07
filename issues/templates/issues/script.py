import re

with open('settings_types.html', 'r', encoding='utf-8') as f:
    text_orig = f.read()

def mk_html(dest, text):
    pl = dest[:-1] + 'ies' if dest.endswith('y') else dest + 's'

    t = text.replace('settings_types', f'settings_{pl}')
    t = t.replace('type_create', f'{dest}_create')
    t = t.replace('type_update', f'{dest}_update')
    t = t.replace('type_delete', f'{dest}_delete')
    t = t.replace('types-list', f'{pl}-list')
    t = t.replace('types_list', f'{pl}_list')
    t = t.replace(' types ', f' {pl} ')
    t = t.replace('types %}', f'{pl} %}}')
    t = t.replace('Types', pl.capitalize())
    t = t.replace('TYPES', pl.upper())
    t = t.replace('Type', dest.capitalize())

    # replace type by dest safely
    t = re.sub(r'\btype\b(?!\s*=|"|\')', dest, t)
    t = t.replace('USER STORY', 'ISSUES')

    aside = f'''<aside class="settings-sections">
                    <div class="settings-group-title">Attributes</div>
                    <a class="settings-link {'active' if dest == 'status' else ''}" href="{{% url 'settings_statuses' %}}">Statuses</a>
                    <a class="settings-link {'active' if dest == 'priority' else ''}" href="{{% url 'settings_priorities' %}}">Priorities</a>
                    <a class="settings-link {'active' if dest == 'severity' else ''}" href="{{% url 'settings_severities' %}}">Severities</a>
                    <a class="settings-link {'active' if dest == 'type' else ''}" href="{{% url 'settings_types' %}}">Types</a>
                </aside>'''
    t = re.sub(r'<aside class="settings-sections">.*?</aside>', aside, t, flags=re.DOTALL)

    return t

with open('settings_priorities.html', 'w', encoding='utf-8') as f:
    f.write(mk_html('priority', text_orig))

with open('settings_severities.html', 'w', encoding='utf-8') as f:
    f.write(mk_html('severity', text_orig))

with open('settings_types.html', 'w', encoding='utf-8') as f:
    f.write(mk_html('type', text_orig))

