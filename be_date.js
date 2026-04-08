window.UniBEDate = window.UniBEDate || (function () {
    var api = {};
    var DEFAULT_OFFSET = 543;

    function pad2(n) {
        return (n < 10 ? '0' : '') + n;
    }

    function formatBE(dt, offset) {
        if (!dt) return '';
        return pad2(dt.getDate()) + '/' +
               pad2(dt.getMonth() + 1) + '/' +
               (dt.getFullYear() + offset);
    }

    function parseBE(raw, offset) {
        raw = Ext.String.trim(raw || '');

        if (!raw) return { matched: true, valid: true, value: null };

        var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
        if (!m) return { matched: false };

        var d   = parseInt(m[1], 10);
        var mon = parseInt(m[2], 10) - 1;
        var yBE = parseInt(m[3], 10);
        var yCE = yBE - offset;

        var dt = new Date(yCE, mon, d);

        if (dt.getFullYear() !== yCE || dt.getMonth() !== mon || dt.getDate() !== d) {
            return { matched: true, valid: false, value: null };
        }

        return { matched: true, valid: true, value: dt };
    }

    function syncPickerHeader(picker) {
        if (!picker || !picker.monthBtn) return;

        var d = picker.getActive ? picker.getActive() : picker.value;
        if (!d) d = picker.value;
        if (!d) return;

        picker.monthBtn.setText(
            Ext.Date.monthNames[d.getMonth()] + ' ' + (d.getFullYear() + (picker._beOffset || DEFAULT_OFFSET))
        );
    }

    function patchMonthPicker(mp, offset) {
        if (!mp) return;

        if (mp._bePatched) {
            mp._beOffset = offset;
            return;
        }

        mp._bePatched = true;
        mp._beOffset = offset;

        var origUpdateBody = mp.updateBody;

        mp.updateBody = function () {
            var r = origUpdateBody.apply(this, arguments);

            if (this.years && this.years.elements) {
                Ext.Array.each(this.years.elements, function (el) {
                    var ce = parseInt(Ext.String.trim(el.innerHTML), 10);
                    if (!isNaN(ce)) {
                        el.innerHTML = String(ce + (mp._beOffset || DEFAULT_OFFSET));
                    }
                });
            }

            return r;
        };
    }

    function patchPicker(field, picker, offset) {
        if (!picker) return;

        picker._beOffset = offset;

        if (!picker._bePatched) {
            picker._bePatched = true;

            var origFullUpdate = picker.fullUpdate;
            if (origFullUpdate) {
                picker.fullUpdate = function () {
                    var r = origFullUpdate.apply(this, arguments);
                    syncPickerHeader(this);
                    return r;
                };
            }

            var origShowMonthPicker = picker.showMonthPicker;
            if (origShowMonthPicker) {
                picker.showMonthPicker = function () {
                    var r = origShowMonthPicker.apply(this, arguments);

                    if (this.monthPicker) {
                        patchMonthPicker(this.monthPicker, this._beOffset || DEFAULT_OFFSET);
                        this.monthPicker.updateBody();
                    }

                    syncPickerHeader(this);
                    return r;
                };
            }

            picker.on('show', function () {
                syncPickerHeader(picker);
            });

            picker.on('select', function () {
                syncPickerHeader(picker);
            });
        }

        Ext.defer(function () {
            syncPickerHeader(picker);
        }, 1);
    }

    api.install = function (field, cfg) {
        cfg = cfg || {};
        var offset = cfg.offset || DEFAULT_OFFSET;

        field._beOffset = offset;

        if (field._beInstalled && !cfg.force) {
            if (field.picker) {
                patchPicker(field, field.picker, offset);
            }
            field.setRawValue(field.valueToRaw(field.getValue()));
            return;
        }

        field._beInstalled = true;

        field._beOrigValueToRaw = field.valueToRaw;
        field._beOrigRawToValue = field.rawToValue;
        field._beOrigCreatePicker = field.createPicker;

        field.valueToRaw = function (value) {
            if (!value) return '';
            return formatBE(value, this._beOffset || offset);
        };

        field.rawToValue = function (rawValue) {
            var parsed = parseBE(rawValue, this._beOffset || offset);

            if (!parsed.matched) {
                if (this._beOrigRawToValue) {
                    return this._beOrigRawToValue.apply(this, arguments);
                }
                return rawValue;
            }

            if (!parsed.valid) {
                return null;
            }

            return parsed.value;
        };

        field.createPicker = function () {
            var picker = field._beOrigCreatePicker.apply(this, arguments);
            patchPicker(field, picker, this._beOffset || offset);
            return picker;
        };

        if (field.picker) {
            patchPicker(field, field.picker, offset);
        }

        field.setRawValue(field.valueToRaw(field.getValue()));
    };

    return api;
})();