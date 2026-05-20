using System.ComponentModel.DataAnnotations;

namespace SaludNova.Frontend.Models
{
    public class PacienteModel
    {
        [Required(ErrorMessage = "Selecciona el tipo de documento")]
        public string Tipo_Documento { get; set; } = "";

        [Required(ErrorMessage = "El número de documento es obligatorio")]
        public String Numero_Documento { get; set; } = "";

        [Required(ErrorMessage = "El nombre es obligatorio")]
        public string Nombre { get; set; } = "";

        [Required(ErrorMessage = "El apellido es obligatorio")]
        public string Apellido { get; set; } = "";

        [Required(ErrorMessage = "El correo es obligatorio")]
        [EmailAddress(ErrorMessage = "Correo inválido")]
        public string Email { get; set; } = "";

        [Required(ErrorMessage = "La contraseña es obligatoria")]
        [MinLength(6, ErrorMessage = "Mínimo 6 caracteres")]
        public string Password { get; set; } = "";

        [Required(ErrorMessage = "El género es obligatorio")]
        public string Genero { get; set; } = "";

        [Required(ErrorMessage = "El teléfono es obligatorio")]
        public string Telefono { get; set; } = "";

        [Required(ErrorMessage = "La ciudad es obligatoria")]
        public string Ciudad { get; set; } = "";

        public DateTime Fecha_Nacimiento { get; set; } = DateTime.Now.AddYears(-18);
        public string Tipo_Sangre { get; set; } = "";
        public string EPS { get; set; } = "";
        public int Id_Regimen { get; set; } = 0;
    }
}