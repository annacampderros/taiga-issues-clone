import os

for fname in ['settings_types.html', 'settings_priorities.html', 'settings_severities.html']:
    with open(fname, 'r', encoding='utf-8') as f:
        t = f.read()

    # The stray div from the form row
    bad_checkbox = '<input type="checkbox" name="is_closed" {% if st.is_closed %}checked{% endif %}></div>'
    # The stray div from the view row
    bad_span = '{% if st.is_closed %}<span class="check-icon">˜‘</span>{% endif %}</div>'

    t = t.replace(bad_checkbox, '')
    t = t.replace(bad_span, '')

    bad_checkbox_auto = '<div class="col-slug"><span class="auto-slug">Auto</span></div>\n                                </div>'
    t = t.replace(bad_checkbox_auto, '<div class="col-slug"><span class="auto-slug">Auto</span></div>')

    t = t.replace('ADD NEW TYPE', f"ADD NEW {'SEVERITY' if 'severities' in fname else ('PRIORITY' if 'priorities' in fname else 'TYPE')}")

    with open(fname, 'w', encoding='utf-8') as f:
        f.write(t)

