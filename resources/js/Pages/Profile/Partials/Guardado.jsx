import { Transition } from '@headlessui/react';
import { Icon } from '@/Components/ui';

/** "Guardado" que aparece un momento junto al botón tras guardar. */
export default function Guardado({ show }) {
    return (
        <Transition show={show} enter="transition ease-in-out" enterFrom="opacity-0" leave="transition ease-in-out" leaveTo="opacity-0">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D5C6E]">
                <Icon name="check" className="w-4 h-4 text-[#1CA9C9]" />
                Guardado
            </p>
        </Transition>
    );
}
